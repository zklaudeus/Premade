import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");

export const createProjectSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
  code: z.string().min(1, "El código es requerido").max(20),
  client: z.string().max(100).nullable().optional().default(""),
  totalHouses: z.number().int().nonnegative().nullable().optional().default(1),
  purchaseOrderQty: z.number().int().nonnegative().nullable().optional().default(0),
  purchaseOrderPrice: z.number().nonnegative().nullable().optional().default(0),
  startDate: dateStr.nullable().optional().default("2026-01-01"),
  targetEndDate: dateStr.nullable().optional().default("2026-12-31"),
});

export const updateProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).nullable().optional(),
  code: z.string().min(1).max(20).nullable().optional(),
  client: z.string().max(100).nullable().optional(),
  status: z.enum(["active", "paused", "completed"]).nullable().optional(),
  totalHouses: z.number().int().positive().nullable().optional(),
  purchaseOrderQty: z.number().int().nonnegative().nullable().optional(),
  purchaseOrderPrice: z.number().nonnegative().nullable().optional(),
  startDate: dateStr.nullable().optional(),
  targetEndDate: dateStr.nullable().optional(),
});

export const deleteProjectSchema = z.object({
  id: z.string().min(1),
});
