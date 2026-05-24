import type { Role } from "../config.js";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        tenantId: string;
        role: Role;
        email: string;
        name: string;
      };
    }
  }
}

export {};
