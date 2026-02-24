import type { FirestoreTimestamp } from "../common";

export interface WorkType {
  id: string;
  name: string;
  /** Tarifa por m² (CLP) que se paga a las cuadrillas por este tipo de trabajo */
  ratePerM2: number;
  status: "active" | "inactive";
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateWorkTypeRequest {
  name: string;
  ratePerM2: number;
}

export interface UpdateWorkTypeRequest {
  id: string;
  name?: string;
  ratePerM2?: number;
  status?: "active" | "inactive";
}
