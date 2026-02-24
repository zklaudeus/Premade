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
  updatedAt?: FirestoreTimestamp;
}

export interface BillingItem {
  variableId: string;
  variableName: string;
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

export interface UpdateBillingStatusRequest {
  id: string;
  status: "draft" | "approved" | "paid";
}

export interface DeleteBillingRequest {
  id: string;
}
