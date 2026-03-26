import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");

export const createProductionEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  crewId: z.string().min(1),
  workTypeId: z.string().min(1, "Tipo de trabajo requerido"),
  date: dateStr,
  quantity: z.number().positive("Debe ser mayor a 0"),
  notes: z.string().nullable().optional(),
});

const bulkItem = z.object({
  variableId: z.string().min(1),
  workTypeId: z.string().min(1),
  quantity: z.number().positive(),
});

export const bulkCreateProductionEntrySchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  crewId: z.string().min(1),
  date: dateStr,
  items: z.array(bulkItem).min(1, "Debe incluir al menos una variable"),
  notes: z.string().nullable().optional(),
});

export const updateProductionEntrySchema = z.object({
  entryId: z.string().min(1),
  date: dateStr.nullable().optional(),
  quantity: z.number().positive("Debe ser mayor a 0").nullable().optional(),
  workTypeId: z.string().min(1).nullable().optional(),
  crewId: z.string().min(1).nullable().optional(),
  notes: z.string().nullable().optional(),
});

export const deleteProductionEntrySchema = z.object({
  entryId: z.string().min(1),
});

export const getProductionEntriesSchema = z.object({
  projectId: z.string().nullable().optional(),
  crewId: z.string().nullable().optional(),
  startDate: dateStr.nullable().optional(),
  endDate: dateStr.nullable().optional(),
});
