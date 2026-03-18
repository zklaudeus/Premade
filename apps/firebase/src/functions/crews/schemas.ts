import { z } from "zod";

export const createCrewSchema = z.object({
  name: z.string().min(1, "El nombre es requerido").max(100),
});

export const updateCrewSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(100).nullable().optional(),
  status: z.enum(["active", "inactive"]).nullable().optional(),
});

export const deleteCrewSchema = z.object({
  id: z.string().min(1),
});

export const addCrewMemberSchema = z.object({
  crewId: z.string().min(1),
  workerId: z.string().min(1),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Formato de fecha inválido (YYYY-MM-DD)"),
});

export const removeCrewMemberSchema = z.object({
  crewId: z.string().min(1),
  workerId: z.string().min(1),
});
