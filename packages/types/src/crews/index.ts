import type { FirestoreTimestamp } from "../common";

export interface Crew {
  id: string;
  name: string;
  members: number;
  status: "active" | "inactive";
  createdAt: FirestoreTimestamp;
}

export interface CreateCrewRequest {
  name: string;
  members: number;
}

export interface UpdateCrewRequest {
  id: string;
  name?: string;
  members?: number;
  status?: "active" | "inactive";
}
