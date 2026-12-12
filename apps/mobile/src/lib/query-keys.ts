export const queryKeys = {
  scope: (serverId: string | undefined, profileId?: string | null) =>
    ["server", serverId ?? "none", "profile", profileId ?? "none"] as const,
};
