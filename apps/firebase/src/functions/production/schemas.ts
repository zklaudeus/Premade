import { z } from "zod";

export const createProductionEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  crewId: z.string().min(1),
  workTypeId: z.string().optional().default(""),
  date: z.string().min(1),
  quantity: z.number().positive("Debe ser mayor a 0"),
  notes: z.string().optional(),
});

const bulkItem = z.object({
  variableId: z.string().min(1),
  quantity: z.number().positive(),
});

export const bulkCreateProductionEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  crewId: z.string().min(1),
  workTypeId: z.string().optional().default(""),
  date: z.string().min(1),
  items: z.array(bulkItem).min(1, "Debe incluir al menos una variable"),
  notes: z.string().optional(),
});

export const getProductionEntriesSchema = z.object({
  projectId: z.string().optional(),
  crewId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
