import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        obsidian: "#07090d",
        panel: "#0c1017",
        panelSoft: "#111622",
        line: "#1d2534",
        lineBright: "#2c384e",
        signal: "#10b981",
        amber: "#f59e0b",
      },
    },
  },
  plugins: [],
};

export default config;
