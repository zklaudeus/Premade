import type { FirestoreTimestamp } from "../common";

export interface WorkType {
  id: string;
  name: string;
  status: "active" | "inactive";
  createdAt: FirestoreTimestamp;
}

export interface CreateWorkTypeRequest {
  name: string;
}

export interface UpdateWorkTypeRequest {
  id: string;
  name?: string;
  status?: "active" | "inactive";
}
