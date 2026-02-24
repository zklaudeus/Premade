import type { FirestoreTimestamp } from "../common";

export interface Crew {
  id: string;
  name: string;
  status: "active" | "inactive";
  createdAt: FirestoreTimestamp;
  updatedAt?: FirestoreTimestamp;
}

export interface CreateCrewRequest {
  name: string;
}

export interface UpdateCrewRequest {
  id: string;
  name?: string;
  status?: "active" | "inactive";
}
