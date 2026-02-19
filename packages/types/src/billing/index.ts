import type { FirestoreTimestamp } from "../common";

export interface BillingEntry {
  id: string;
  projectId: string;
  crewId: string;
  period: string;
  items: BillingItem[];
  totalAmount: number;
  status: "draft" | "approved" | "paid";
  createdBy: string;
  createdAt: FirestoreTimestamp;
}

export interface BillingItem {
  variableId: string;
  variableName: string;
  quantity: number;
  unitCost: number;
  subtotal: number;
}

export interface GenerateBillingRequest {
  projectId: string;
  crewId: string;
  period: string;
}

export interface UpdateBillingStatusRequest {
  id: string;
  status: "draft" | "approved" | "paid";
}
