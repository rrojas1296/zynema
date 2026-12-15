import type { RequestOptions } from "./request";

export interface ApiEndpoint {
  url: string;
  id: string;
  name: string;
}

export interface AuthenticatedClient {
  readonly server: ApiEndpoint;
  call<T>(path: string, options?: RequestOptions): Promise<T>;
}
