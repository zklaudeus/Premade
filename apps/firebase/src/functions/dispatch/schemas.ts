import { z } from "zod";

export const createDispatchEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  date: z.string().min(1),
  quantity: z.number().positive("Debe ser mayor a 0"),
  destination: z.string().optional(),
  notes: z.string().optional(),
});

export const getDispatchEntriesSchema = z.object({
  projectId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
