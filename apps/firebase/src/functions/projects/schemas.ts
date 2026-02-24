import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");

export const createProjectSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
  code: z.string().min(1, "El código es requerido").max(20),
  client: z.string().min(1, "El cliente es requerido").max(100),
  totalHouses: z.number().int().positive("Debe ser mayor a 0"),
  startDate: dateStr,
  targetEndDate: dateStr,
});

export const updateProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(20).optional(),
  client: z.string().min(1).max(100).optional(),
  status: z.enum(["active", "paused", "completed"]).optional(),
  totalHouses: z.number().int().positive().optional(),
  startDate: dateStr.optional(),
  targetEndDate: dateStr.optional(),
});

export const deleteProjectSchema = z.object({
  id: z.string().min(1),
});
