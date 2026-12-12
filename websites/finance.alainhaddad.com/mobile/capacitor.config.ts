import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.liteweb.finance",
  appName: "Family Finance",
  webDir: "dist",
  android: {
    adjustMarginsForEdgeToEdge: "auto",
  },
  plugins: {
    Keyboard: {
      resize: "none",
    },
  },
};

export default config;
