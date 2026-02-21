import { z } from "zod";

export const createWorkTypeSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
});

export const updateWorkTypeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const deleteWorkTypeSchema = z.object({
  id: z.string().min(1),
});
