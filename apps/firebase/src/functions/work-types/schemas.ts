import { z } from "zod";

export const createWorkTypeSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
  ratePerM2: z.number().positive("La tarifa debe ser mayor a 0"),
});

export const updateWorkTypeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).nullable().optional(),
  ratePerM2: z.number().positive("La tarifa debe ser mayor a 0").nullable().optional(),
  status: z.enum(["active", "inactive"]).nullable().optional(),
});

export const deleteWorkTypeSchema = z.object({
  id: z.string().min(1),
});
