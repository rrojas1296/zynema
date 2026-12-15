import { colors, radius } from "./src/assets/brand/tokens.js";

export default {
  theme: {
    extend: {
      colors: { brand: colors },
      borderRadius: { brand: radius },
      fontFamily: { sans: ["Geist Variable", "system-ui", "sans-serif"] },
    },
  },
};
