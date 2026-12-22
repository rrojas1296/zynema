export const palettes = {
  dark: {
    background: "#090B11",
    foreground: "#F4F4F6",
    primary: "#292D35",
    secondary: "#191E28",
    card: "#11151D",
    border: "#303641",
    input: "#7D838E",
    muted: "#AFB1BB",
    emphasis: "#E1E1E7",
    destructive: "#ff8495",
    success: "#75dfa8",
    warning: "#f6c46c",
  },
  light: {
    background: "#fafafa",
    foreground: "#141414",
    primary: "#293244",
    secondary: "#f0f0f0",
    card: "#ffffff",
    border: "#d5d5d5",
    input: "#c4c4c4",
    muted: "#595959",
    emphasis: "#303641",
    destructive: "#b91c3b",
    success: "#137847",
    warning: "#875d08",
  },
} as const;

export const mobileGradients = {
  screen: [palettes.dark.secondary, palettes.dark.background],
  panel: [palettes.dark.secondary, palettes.dark.card],
  selected: [palettes.dark.primary, "#20242C"],
  auth: ["#090B1191", "#11151DEB", palettes.dark.background],
  navigation: ["#11151DF7", "#090B11FC"],
  playerTop: ["#090B11F5", "#090B11AB", "#090B1100"],
  playerBottom: ["#090B1100", "#090B11C9", "#090B11FA"],
} as const;

export const designTokens = {
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, section: 40 },
  radius: { sm: 8, md: 12, lg: 16 },
  typography: { caption: 12, body: 16, title: 24, display: 36 },
  interaction: { minimumTarget: 48, disabledOpacity: 0.5 },
};
