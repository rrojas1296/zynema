export const palettes = {
  dark: {
    background: "#0b0b0b",
    foreground: "#fafafa",
    primary: "#7407f0",
    secondary: "#141414",
    card: "#1c1c1c",
    border: "#2b2b2b",
    input: "#383838",
    muted: "#a3a3a3",
    destructive: "#ff8495",
    success: "#75dfa8",
    warning: "#f6c46c",
  },
  light: {
    background: "#fafafa",
    foreground: "#141414",
    primary: "#7407f0",
    secondary: "#f0f0f0",
    card: "#ffffff",
    border: "#d5d5d5",
    input: "#c4c4c4",
    muted: "#595959",
    destructive: "#b91c3b",
    success: "#137847",
    warning: "#875d08",
  },
} as const;

export const designTokens = {
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, section: 40 },
  radius: { sm: 8, md: 12, lg: 16 },
  typography: { caption: 12, body: 16, title: 24, display: 36 },
  interaction: { minimumTarget: 48, disabledOpacity: 0.5 },
};
