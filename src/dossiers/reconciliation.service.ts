import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import * as ExcelJS from "exceljs";
import * as fs from "fs";
import * as path from "path";
import * as csv from "csv-parse/sync";
import { generateId } from "../common/util/id";

/**
 * Excel/CSV reconciliation engine.
 *
 * Requirements from spec:
 * - Upload multiple XLSX and CSV files
 * - Preview worksheets
 * - Select comparison columns
 * - Map different column names
 * - Normalize whitespace and formatting
 * - Exact + configurable fuzzy matching
 * - Identify matched / unmatched / duplicates / conflicts
 * - Generate reconciliation report
 * - Human reviewer confirms proposed matches
 * - Export results to XLSX
 * - Preserve original file, row reference, worksheet, rules, confidence, result,
 *   reviewer decision, processing timestamp
 * - Never silently overwrite original data; never treat fuzzy match as confirmed
 */
@Injectable()
export class ReconciliationService {
  constructor(private prisma: PrismaService) {}

  /**
   * Parse an uploaded file (XLSX or CSV) into an array of worksheets.
   * Each worksheet: { name, rows: Array<Record<string, any>> }
   */
  async parseFile(filePath: string, mimeType: string) {
    const ext = path.extname(filePath).toLowerCase();

    if (ext === ".csv" || mimeType === "text/csv") {
      const content = fs.readFileSync(filePath, "utf8");
      const records = csv.parse(content, {
        columns: true,
        skip_empty_lines: true,
        trim: true,
      });
      return [
        {
          name: "Sheet1",
          rows: records.map((r: any, i) => ({ ...r, _rowIndex: i + 2 })), // row 1 = header
        },
      ];
    }

    if (ext === ".xlsx" || ext === ".xls") {
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.readFile(filePath);
      const sheets = [];
      for (const worksheet of workbook.worksheets) {
        const rows: any[] = [];
        let header: string[] | null = null;
        worksheet.eachRow((row, rowNumber) => {
          const values: any[] = [];
          row.eachCell((cell) => {
            values.push(cell.value);
          });
          if (rowNumber === 1) {
            header = values.map((v) => String(v ?? "").trim());
          } else if (header) {
            const obj: any = { _rowIndex: rowNumber };
            header.forEach((h, idx) => {
              obj[h] = values[idx];
            });
            rows.push(obj);
          }
        });
        sheets.push({ name: worksheet.name, rows });
      }
      return sheets;
    }

    throw new BadRequestException("Định dạng tệp không được hỗ trợ (chỉ XLSX/CSV)");
  }

  async createJob({
    title,
    primaryFileId,
    comparisonFileId,
    matchingConfiguration,
    createdByUserId,
  }: {
    title: string;
    primaryFileId: string;
    comparisonFileId?: string;
    matchingConfiguration: any;
    createdByUserId?: string;
  }) {
    return this.prisma.reconciliationJob.create({
      data: {
        id: generateId(),
        title,
        primaryFileId,
        comparisonFileId: comparisonFileId || null,
        matchingConfiguration: JSON.stringify(matchingConfiguration || {}),
        status: "pending",
        createdByUserId,
      },
      include: {
        primaryFile: true,
        comparisonFile: true,
        createdByUser: { select: { id: true, username: true, fullName: true } },
      },
    });
  }

  async runJob(jobId: string) {
    const job = await this.prisma.reconciliationJob.findUnique({
      where: { id: jobId },
      include: { primaryFile: true, comparisonFile: true },
    });
    if (!job) throw new NotFoundException("Không tìm thấy công việc đối chiếu");

    await this.prisma.reconciliationJob.update({
      where: { id: jobId },
      data: { status: "running" },
    });

    try {
      if (!job.primaryFile) {
        throw new BadRequestException("Công việc đối chiếu cần tệp chính");
      }
      const config = JSON.parse(job.matchingConfiguration || "{}");
      const primarySheets = await this.parseFile(
        job.primaryFile.storageKey,
        job.primaryFile.mimeType,
      );
      const comparisonSheets = job.comparisonFile
        ? await this.parseFile(
            job.comparisonFile.storageKey,
            job.comparisonFile.mimeType,
          )
        : [];

      const primaryColumnMap = config.primaryColumnMap || {}; // { sheetName: { colName: stdName } }
      const comparisonColumnMap = config.comparisonColumnMap || {};
      const matchColumns = config.matchColumns || []; // [stdName]
      const fuzzy = config.fuzzyMatch || false;
      const fuzzyThreshold = config.fuzzyThreshold || 0.85;

      const results: any[] = [];

      // Build index of comparison rows by normalized key
      const comparisonIndex = new Map<string, { sheet: string; row: any }[]>();
      for (const sheet of comparisonSheets) {
        const cmap = comparisonColumnMap[sheet.name] || {};
        for (const row of sheet.rows) {
          const key = this.buildMatchKey(row, matchColumns, cmap);
          if (key) {
            if (!comparisonIndex.has(key)) comparisonIndex.set(key, []);
            comparisonIndex.get(key)!.push({ sheet: sheet.name, row });
          }
        }
      }

      // Compare primary against comparison
      const matchedPrimaryKeys = new Set<string>();
      for (const sheet of primarySheets) {
        const pmap = primaryColumnMap[sheet.name] || {};
        for (const row of sheet.rows) {
          const key = this.buildMatchKey(row, matchColumns, pmap);
          const candidates = key ? comparisonIndex.get(key) || [] : [];
          const isDuplicate = candidates.length > 1;

          if (candidates.length === 0) {
            results.push({
              reconciliationJobId: jobId,
              sourceSheet: sheet.name,
              sourceRow: row._rowIndex,
              comparisonSheet: null,
              comparisonRow: null,
              matchType: "unmatched",
              confidenceScore: null,
              differencesJson: JSON.stringify({ reason: "Không tìm thấy đối ứng" }),
              reviewerStatus: "pending",
            });
          } else {
            if (key) matchedPrimaryKeys.add(key);
            const best = candidates[0];
            const bestCmap = comparisonColumnMap[best.sheet] || {};
            const confidence = fuzzy
              ? this.fuzzyScore(row, best.row, matchColumns, pmap, bestCmap)
              : 1;
            results.push({
              reconciliationJobId: jobId,
              sourceSheet: sheet.name,
              sourceRow: row._rowIndex,
              comparisonSheet: best.sheet,
              comparisonRow: best.row._rowIndex,
              matchType: isDuplicate ? "duplicate" : (confidence >= fuzzyThreshold ? "exact" : "fuzzy"),
              confidenceScore: confidence,
              differencesJson: JSON.stringify({}),
              reviewerStatus: "pending",
            });
          }
        }
      }

      // Unmatched comparison rows
      for (const sheet of comparisonSheets) {
        const cmap = comparisonColumnMap[sheet.name] || {};
        for (const row of sheet.rows) {
          const key = this.buildMatchKey(row, matchColumns, cmap);
          if (key && !matchedPrimaryKeys.has(key)) {
            results.push({
              reconciliationJobId: jobId,
              sourceSheet: null,
              sourceRow: null,
              comparisonSheet: sheet.name,
              comparisonRow: row._rowIndex,
              matchType: "unmatched",
              confidenceScore: null,
              differencesJson: JSON.stringify({ reason: "Không có trong tệp chính" }),
              reviewerStatus: "pending",
            });
          }
        }
      }

      // Bulk insert results
      for (const r of results) {
        await this.prisma.reconciliationResult.create({
          data: {
            id: generateId(),
            ...r,
            reviewerId: null,
          },
        });
      }

      await this.prisma.reconciliationJob.update({
        where: { id: jobId },
        data: { status: "completed", completedAt: new Date() },
      });

      return this.getJob(jobId);
    } catch (err: any) {
      await this.prisma.reconciliationJob.update({
        where: { id: jobId },
        data: { status: "failed" },
      });
      throw err;
    }
  }

  async getJob(jobId: string) {
    const job = await this.prisma.reconciliationJob.findUnique({
      where: { id: jobId },
      include: {
        primaryFile: true,
        comparisonFile: true,
        createdByUser: { select: { id: true, username: true, fullName: true } },
        results: {
          orderBy: [{ sourceSheet: "asc" }, { sourceRow: "asc" }],
          include: {
            reviewer: { select: { id: true, username: true, fullName: true } },
          },
        },
      },
    });
    if (!job) throw new NotFoundException("Không tìm thấy công việc đối chiếu");
    return job;
  }

  async reviewResult(resultId: string, decision: "confirmed" | "rejected", reviewerId: string) {
    const result = await this.prisma.reconciliationResult.findUnique({
      where: { id: resultId },
    });
    if (!result) throw new NotFoundException("Không tìm thấy kết quả đối chiếu");

    return this.prisma.reconciliationResult.update({
      where: { id: resultId },
      data: {
        reviewerStatus: decision,
        reviewerId,
      },
    });
  }

  async exportReport(jobId: string) {
    const job = await this.getJob(jobId);
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Kết quả đối chiếu");

    sheet.columns = [
      { header: "Tệp gốc / Bản ghi", key: "source", width: 30 },
      { header: "Hàng gốc", key: "sourceRow", width: 15 },
      { header: "Tệp đối chiếu", key: "compSheet", width: 30 },
      { header: "Hàng đối chiếu", key: "compRow", width: 15 },
      { header: "Loại khớp", key: "matchType", width: 20 },
      { header: "Độ tin cậy", key: "confidence", width: 15 },
      { header: "Trạng thái duyệt", key: "reviewerStatus", width: 20 },
      { header: "Người duyệt", key: "reviewer", width: 25 },
      { header: "Thời gian", key: "createdAt", width: 20 },
    ];

    for (const r of job.results) {
      sheet.addRow({
        source: `${r.sourceSheet || "(n/a)"}#${r.sourceRow || "-"}`,
        sourceRow: r.sourceRow || "",
        compSheet: r.comparisonSheet || "",
        compRow: r.comparisonRow || "",
        matchType: r.matchType,
        confidence: r.confidenceScore?.toFixed(2) || "",
        reviewerStatus: r.reviewerStatus,
        reviewer: r.reviewer?.fullName || "",
        createdAt: r.createdAt?.toISOString?.() || "",
      });
    }

    const fileName = `reconciliation-${jobId}.xlsx`;
    const outDir = path.resolve(process.cwd(), "uploads");
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, fileName);
    await workbook.xlsx.writeFile(outPath);

    return { path: outPath, fileName, jobId };
  }

  private buildMatchKey(row: any, matchColumns: string[], columnMap: Record<string, string>) {
    if (!matchColumns || matchColumns.length === 0) return null;
    const parts: string[] = [];
    for (const std of matchColumns) {
      // Find actual column name in row that maps to std
      let actualCol = null;
      for (const [actual, mapped] of Object.entries(columnMap)) {
        if (mapped === std) { actualCol = actual; break; }
      }
      if (!actualCol) {
        // Fallback: use std directly if it exists in row
        actualCol = std;
      }
      const val = row[actualCol];
      parts.push(val == null ? "" : String(val).trim().toLowerCase());
    }
    return parts.join("||");
  }

  private fuzzyScore(
    rowA: any,
    rowB: any,
    matchColumns: string[],
    pmap: Record<string, string>,
    cmap: Record<string, string>,
  ): number {
    if (!matchColumns.length) return 0;
    let total = 0;
    for (const std of matchColumns) {
      let ca = null, cb = null;
      for (const [actual, mapped] of Object.entries(pmap)) {
        if (mapped === std) ca = actual;
      }
      for (const [actual, mapped] of Object.entries(cmap)) {
        if (mapped === std) cb = actual;
      }
      const va = String(rowA[ca ?? std] ?? "").trim().toLowerCase();
      const vb = String(rowB[cb ?? std] ?? "").trim().toLowerCase();
      total += this.similarity(va, vb);
    }
    return total / matchColumns.length;
  }

  private similarity(a: string, b: string): number {
    if (a === b) return 1;
    if (!a || !b) return 0;
    const longer = a.length >= b.length ? a : b;
    const shorter = a.length >= b.length ? b : a;
    const editDistance = this.levenshtein(longer, shorter);
    return (longer.length - editDistance) / longer.length;
  }

  private levenshtein(a: string, b: string): number {
    const m = a.length, n = b.length;
    const dp: number[][] = [];
    for (let i = 0; i <= m; i++) dp[i] = [i];
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        if (a[i - 1] === b[j - 1]) dp[i][j] = dp[i - 1][j - 1];
        else dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
    return dp[m][n];
  }
}
