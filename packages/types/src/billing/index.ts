import type { FirestoreTimestamp } from "../common";

export interface BillingEntry {
  id: string;
  /** @deprecated — old per-project model. New entries omit this. */
  projectId?: string;
  crewId: string;
  /** All crew names when worker belongs to multiple crews */
  crewNames?: string[];
  /** Worker this report belongs to (per-worker model) */
  workerId?: string;
  workerName?: string;
  /** Human-readable period e.g. "2026-01-01 — 2026-01-31" (legacy) */
  period: string;
  /** Month in "YYYY-MM" format (new model) */
  month?: string;
  items: BillingItem[];
  totalAmount: number;
  status: "unpaid" | "paid";
  createdBy: string;
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface BillingItem {
  variableId: string;
  variableName: string;
  variableCode?: string;
  /** Project this item belongs to (new monthly model) */
  projectId?: string;
  projectName?: string;
  quantity: number;
  m2: number;
  ratePerM2: number;
  subtotal: number;
}

export interface GenerateBillingRequest {
  projectId: string;
  crewId: string;
  startDate: string;
  endDate: string;
}

export interface GenerateMonthlyBillingRequest {
  crewId: string;
  month: string;
}

export interface GenerateWorkerBillingRequest {
  workerId: string;
  month: string;
}

export interface UpdateBillingStatusRequest {
  id: string;
  status: "unpaid" | "paid";
}

export interface DeleteBillingRequest {
  id: string;
}
