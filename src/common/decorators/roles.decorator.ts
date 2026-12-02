import { SetMetadata } from "@nestjs/common";
import { RoleCode } from "../types";

export const Roles = (...roles: RoleCode[]) => {
  return (target: any, key: string, descriptor: any) => {
    SetMetadata("roles", roles)(target, key, descriptor);
  };
};
