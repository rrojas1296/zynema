export type StorageType = "LOCAL" | "AMAZON_S3" | "BACKBLAZE_B2";

export type StorageCredentials =
  | { type: "LOCAL"; root: string }
  | {
      type: "AMAZON_S3";
      bucket: string;
      region: string;
      accessKey: string;
      secretKey: string;
      prefix: string;
    }
  | {
      type: "BACKBLAZE_B2";
      bucket: string;
      region: string;
      accessKey: string;
      secretKey: string;
      prefix: string;
      endpoint: string;
    };

export interface StorageInput {
  name: string;
  credentials: StorageCredentials;
}

export interface StorageEntry {
  name: string;
  key: string;
  kind: "directory" | "file";
  bytes: string | null;
}

export interface StoragePage {
  items: StorageEntry[];
  cursor: string | null;
}

export interface BrowseStorageRequest {
  path: string;
  q: string;
  cursor?: string;
}
