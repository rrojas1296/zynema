export type UploadTarget = {
  storageId: string;
  targetId: string;
  kind: "movie" | "episode";
  folder: string;
};
export type UploadAssignment = {
  type: "MOVIE" | "SERIES";
  operationId: string;
  mediaId?: string;
  tmdbId?: number;
  title?: string;
  year?: number;
  season?: number;
  episode?: number;
};
export type UploadPart = { number: number; size: number; checksum: string };
export type UploadStatus = "UPLOADING" | "QUEUED" | "PROCESSING" | "READY" | "ERROR" | "CANCELLED";
export interface UploadSnapshot {
  id: string;
  status: UploadStatus;
  mode: "local" | "multipart";
  partSize: number;
  size: string;
  storageId: string;
  targetId: string;
  kind: "movie" | "episode";
  folder: string;
  originalName: string;
  lastModified: number | null;
  parts: UploadPart[];
  error: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}
export type QueueStatus =
  | UploadStatus
  | "PENDING"
  | "PREPARING"
  | "VERIFYING"
  | "PAUSED"
  | "NEEDS_FILE"
  | "RETRY_WAIT"
  | "OTHER_TAB"
  | "CANCELLING";
export interface UploadJob {
  id: string;
  name: string;
  size: number;
  lastModified: number;
  target: UploadTarget;
  assignment?: UploadAssignment;
  state: QueueStatus;
  bytes: number;
  error?: string;
  server?: UploadSnapshot;
  file?: File;
  speed: number;
}
export interface QueueInput {
  id: string;
  file: File;
  target: UploadTarget;
  assignment?: UploadAssignment;
}
