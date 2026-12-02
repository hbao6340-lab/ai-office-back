import { ExtractJwt, Strategy } from "passport-jwt";
import { Injectable } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { configService } from "../../config/config.service";

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(Strategy, "refresh") {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromBodyField("refreshToken"),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-me-32-chars",
    });
  }

  validate(payload: any) {
    return payload;
  }
}
