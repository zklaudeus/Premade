import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha debe tener formato YYYY-MM-DD");

export const createInvoiceSchema = z.object({
  projectId: z.string().min(1),
  invoiceNumber: z.string().min(1),
  date: dateStr,
  clientName: z.string().min(1),
  dispatchEntryIds: z.array(z.string().min(1)).min(1),
  taxRate: z.number().min(0).max(100).nullable().optional().default(19),
  notes: z.string().nullable().optional(),
  paid: z.boolean().nullable().optional().default(false),
});

export const getInvoicesSchema = z.object({
  projectId: z.string().nullable().optional(),
});

export const updateInvoiceStatusSchema = z.object({
  invoiceId: z.string().min(1),
  status: z.enum(["paid", "unpaid"]),
});

export const deleteInvoiceSchema = z.object({
  invoiceId: z.string().min(1),
});
