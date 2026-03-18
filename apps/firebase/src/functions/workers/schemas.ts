import { z } from "zod";

export const createWorkerSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
  rut: z
    .string()
    .max(12)
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
});

export const updateWorkerSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).nullable().optional(),
  rut: z
    .string()
    .max(12)
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
  status: z.enum(["active", "inactive"]).optional(),
});

export const deleteWorkerSchema = z.object({
  id: z.string().min(1),
});
