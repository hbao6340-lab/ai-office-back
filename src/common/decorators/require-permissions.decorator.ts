import { SetMetadata, UseGuards } from "@nestjs/common";
import { RoleCode } from "../types";

export const RequirePermissions = (permissions: string[], roles?: RoleCode[]) => {
  return (target: any, key: string, descriptor: any) => {
    SetMetadata("permissions", permissions)(target, key, descriptor);
    if (roles) SetMetadata("roles", roles)(target, key, descriptor);
  };
};
