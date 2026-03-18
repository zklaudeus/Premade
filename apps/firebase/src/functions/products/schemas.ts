import { z } from "zod";

export const createProductSchema = z.object({
  projectId: z.string().min(1, "El proyecto es requerido"),
  name: z.string().min(1, "El nombre es requerido").max(100),
  code: z.string().min(1, "El código es requerido").max(20),
  quantity: z.number().int().positive("Debe ser mayor a 0"),
  price: z.number().nonnegative().nullable().optional(),
  costPerM2: z.number().nonnegative().nullable().optional(),
});

export const updateProductSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1).max(100).nullable().optional(),
  code: z.string().min(1).max(20).nullable().optional(),
  quantity: z.number().int().positive().nullable().optional(),
  price: z.number().nonnegative().nullable().optional(),
  costPerM2: z.number().nonnegative().nullable().optional(),
  status: z.enum(["active", "completed"]).nullable().optional(),
});

export const createVariableSchema = z
  .object({
    projectId: z.string().min(1, "El proyecto es requerido"),
    productId: z.string().min(1, "El producto es requerido"),
    kind: z.enum(["component", "material"]).default("component"),
    name: z.string().min(1, "El nombre es requerido").max(100),
    code: z.string().min(1, "El código es requerido").max(20),
    requiredPerUnit: z
      .number()
      .positive("Debe ser mayor a 0")
      .or(z.null())
      .transform((v) => v ?? 1),
    unitCost: z
      .number()
      .nonnegative()
      .nullable()
      .optional()
      .transform((v) => v ?? 0),
    m2: z
      .number()
      .nonnegative()
      .nullable()
      .optional()
      .transform((v) => v ?? undefined),
    price: z
      .number()
      .nonnegative()
      .nullable()
      .optional()
      .transform((v) => v ?? undefined),
    unit: z.string().min(1, "La unidad es requerida").max(20),
    workTypeIds: z.array(z.string().min(1)).default([]),
  })
  .refine((data) => data.kind !== "component" || data.workTypeIds.length > 0, {
    message: "Los componentes deben tener al menos un tipo de trabajo",
    path: ["workTypeIds"],
  });

export const updateVariableSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
  kind: z.enum(["component", "material"]).nullable().optional(),
  name: z.string().min(1).max(100).nullable().optional(),
  code: z.string().min(1).max(20).nullable().optional(),
  requiredPerUnit: z.number().positive().nullable().optional(),
  unitCost: z.number().nonnegative().nullable().optional(),
  m2: z.number().nonnegative().nullable().optional(),
  price: z.number().nonnegative().nullable().optional(),
  unit: z.string().min(1).max(20).nullable().optional(),
  workTypeIds: z.array(z.string().min(1)).nullable().optional(),
});

export const deleteVariableSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
  variableId: z.string().min(1),
});

export const getProductsByProjectSchema = z.object({
  projectId: z.string().min(1, "projectId es requerido"),
});

export const getVariablesByProductSchema = z.object({
  projectId: z.string().min(1, "projectId es requerido"),
  productId: z.string().min(1, "productId es requerido"),
});

export const deleteProductSchema = z.object({
  projectId: z.string().min(1),
  productId: z.string().min(1),
});
