import { z } from "zod";

export const generateBillingSchema = z.object({
  projectId: z.string().min(1),
  crewId: z.string().min(1),
  period: z.string().min(1, "El período es requerido"),
});

export const getBillingEntriesSchema = z.object({
  projectId: z.string().optional(),
  crewId: z.string().optional(),
  period: z.string().optional(),
});

export const updateBillingStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["draft", "approved", "paid"]),
});
