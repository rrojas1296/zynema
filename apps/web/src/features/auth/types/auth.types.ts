export interface Account {
  id: string;
  name: string;
  email: string;
  role: "ROOT" | "ADMIN" | "USER";
  mustChangePassword: boolean;
  activationPending?: boolean;
}

export interface Session {
  account: Account;
  accessToken: string;
  // Only the direct, cross-origin client receives this legacy credential.
  refreshToken?: string;
}

export interface DeviceInput {
  installationId: string;
  name: string;
  platform: string;
  type: "WEB";
}

export interface LoginUserRequest {
  email: string;
  password: string;
  device: DeviceInput;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  password: string;
  confirmation: string;
}
