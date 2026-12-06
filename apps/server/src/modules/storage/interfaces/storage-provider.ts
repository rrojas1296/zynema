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

export interface StorageProvider {
  testConnection(): Promise<void>;
  browse(path: string, search: string, cursor?: string): Promise<StoragePage>;
  createDirectory(path: string): Promise<void>;
}
