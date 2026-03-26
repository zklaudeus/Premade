import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");

export const createDispatchEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  date: dateStr,
  quantity: z.number().positive("Debe ser mayor a 0"),
  dispatchMode: z.enum(["complete", "panels"]).optional().default("panels"),
  housesDispatched: z.number().nullable().optional(),
  destination: z.string().nullable().optional(),
  guideNumber: z.string().nullable().optional(),
  invoiced: z.boolean().nullable().optional().default(false),
  notes: z.string().nullable().optional(),
});

const bulkDispatchItem = z.object({
  variableId: z.string().min(1),
  quantity: z.number().positive(),
});

export const bulkCreateDispatchSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  date: dateStr,
  mode: z.enum(["complete", "panels"]),
  houses: z.number().positive().nullable().optional(),
  items: z.array(bulkDispatchItem).nullable().optional(),
  destination: z.string().nullable().optional(),
  guideNumber: z.string().nullable().optional(),
  invoiced: z.boolean().nullable().optional().default(false),
  notes: z.string().nullable().optional(),
});

export const updateDispatchEntrySchema = z.object({
  entryId: z.string().min(1),
  date: dateStr.nullable().optional(),
  quantity: z.number().positive("Debe ser mayor a 0").nullable().optional(),
  destination: z.string().nullable().optional(),
  guideNumber: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const deleteDispatchEntrySchema = z.object({
  entryId: z.string().min(1),
});

export const getDispatchEntriesSchema = z.object({
  projectId: z.string().nullable().optional(),
  startDate: dateStr.nullable().optional(),
  endDate: dateStr.nullable().optional(),
});
