import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");

export const createProjectSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
  code: z.string().min(1, "El código es requerido").max(20),
  client: z.string().max(100).optional().default(""),
  totalHouses: z.number().int().positive("Debe ser mayor a 0").optional().default(0),
  purchaseOrderQty: z.number().int().nonnegative().optional().default(0),
  purchaseOrderPrice: z.number().nonnegative().optional().default(0),
  startDate: dateStr.optional().default("2026-01-01"),
  targetEndDate: dateStr.optional().default("2026-12-31"),
});

export const updateProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(20).optional(),
  client: z.string().min(1).max(100).optional(),
  status: z.enum(["active", "paused", "completed"]).optional(),
  totalHouses: z.number().int().positive().optional(),
  purchaseOrderQty: z.number().int().nonnegative().optional(),
  purchaseOrderPrice: z.number().nonnegative().optional(),
  startDate: dateStr.optional(),
  targetEndDate: dateStr.optional(),
});

export const deleteProjectSchema = z.object({
  id: z.string().min(1),
});
