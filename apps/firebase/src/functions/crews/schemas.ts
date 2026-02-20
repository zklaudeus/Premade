import { z } from "zod";

export const createCrewSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
  members: z.number().int().positive("Debe ser mayor a 0"),
});

export const updateCrewSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  members: z.number().int().positive().optional(),
  status: z.enum(["active", "inactive"]).optional(),
});

export const deleteCrewSchema = z.object({
  id: z.string().min(1),
});
