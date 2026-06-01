import { PrismaClient } from "@prisma/client";
import { loadLocalEnv } from "./env.js";

loadLocalEnv();

export const prisma = new PrismaClient();
