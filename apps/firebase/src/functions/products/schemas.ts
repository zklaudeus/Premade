import { z } from "zod";

export const createProductSchema = z.object({
  projectId: z.string().min(1, "El proyecto es requerido"),
  name: z.string().min(1, "El nombre es requerido").max(100),
  code: z.string().min(1, "El código es requerido").max(20),
  quantity: z.number().int().positive("Debe ser mayor a 0"),
});

export const updateProductSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(20).optional(),
  quantity: z.number().int().positive().optional(),
  status: z.enum(["active", "completed"]).optional(),
});

export const createVariableSchema = z.object({
  projectId: z.string().min(1, "El proyecto es requerido"),
  productId: z.string().min(1, "El producto es requerido"),
  name: z.string().min(1, "El nombre es requerido").max(100),
  code: z.string().min(1, "El código es requerido").max(20),
  requiredPerUnit: z.number().positive("Debe ser mayor a 0"),
  unitCost: z.number().nonnegative("El costo no puede ser negativo"),
  unit: z.string().min(1, "La unidad es requerida").max(20),
  workTypeIds: z.array(z.string().min(1)).default([]),
});

export const updateVariableSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  name: z.string().min(1).max(100).optional(),
  code: z.string().min(1).max(20).optional(),
  requiredPerUnit: z.number().positive().optional(),
  unitCost: z.number().nonnegative().optional(),
  unit: z.string().min(1).max(20).optional(),
  workTypeIds: z.array(z.string().min(1)).optional(),
});

export const deleteVariableSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
});
