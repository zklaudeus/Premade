import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");
const monthStr = z.string().regex(/^\d{4}-\d{2}$/, "Mes debe tener formato YYYY-MM");

export const generateBillingSchema = z
  .object({
    projectId: z.string().min(1),
    crewId: z.string().min(1),
    startDate: dateStr,
    endDate: dateStr,
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "La fecha de fin debe ser igual o posterior a la de inicio",
    path: ["endDate"],
  });

export const generateMonthlyBillingSchema = z.object({
  crewId: z.string().min(1),
  month: monthStr,
});

export const getBillingEntriesSchema = z.object({
  projectId: z.string().optional(),
  crewId: z.string().optional(),
  month: z.string().optional(),
});

export const updateBillingStatusSchema = z.object({
  id: z.string().min(1),
  status: z.enum(["draft", "approved", "paid"]),
});

export const deleteBillingSchema = z.object({
  id: z.string().min(1),
});
