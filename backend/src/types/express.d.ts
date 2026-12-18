import type { RoleCode } from "../constants/roles";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        email: string;
        roles: RoleCode[];
        tokenVersion: number;
        mustChangePassword: boolean;
      };
    }
  }
}

export {};
