export interface Account {
  id: string;
  name: string;
  mustChangePassword: boolean;
}
export interface Session {
  account: Account;
  accessToken: string;
  refreshToken: string;
}
