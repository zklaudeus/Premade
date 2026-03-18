import type { FirestoreTimestamp } from "../common";

export interface Worker {
  id: string;
  name: string;
  rut?: string;
  status: "active" | "inactive";
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateWorkerRequest {
  name: string;
  rut?: string;
}

export interface UpdateWorkerRequest {
  id: string;
  name?: string;
  rut?: string;
  status?: "active" | "inactive";
}
