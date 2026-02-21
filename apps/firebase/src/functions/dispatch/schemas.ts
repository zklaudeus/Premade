import { z } from "zod";

export const createDispatchEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  date: z.string().min(1),
  quantity: z.number().positive("Debe ser mayor a 0"),
  dispatchMode: z.enum(["complete", "panels"]).optional().default("panels"),
  housesDispatched: z.number().optional(),
  destination: z.string().optional(),
  notes: z.string().optional(),
});

const bulkDispatchItem = z.object({
  variableId: z.string().min(1),
  quantity: z.number().positive(),
});

export const bulkCreateDispatchSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  date: z.string().min(1),
  mode: z.enum(["complete", "panels"]),
  houses: z.number().positive().optional(),
  items: z.array(bulkDispatchItem).optional(),
  destination: z.string().optional(),
  notes: z.string().optional(),
});

export const getDispatchEntriesSchema = z.object({
  projectId: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
