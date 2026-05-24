import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#fdfdfd",
        graphite: "#18201f",
        muted: "#66716f",
        line: "#dbe5e1",
        glass: "rgba(255, 255, 255, 0.76)",
        civic: "#0f766e",
        mint: "#16a085",
        amber: "#b7791f",
        danger: "#b42318"
      },
      boxShadow: {
        glass: "0 18px 50px rgba(24, 32, 31, 0.08)",
        tight: "0 8px 22px rgba(24, 32, 31, 0.07)"
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["IBM Plex Mono", "ui-monospace", "SFMono-Regular", "Consolas", "monospace"]
      }
    }
  },
  plugins: []
} satisfies Config;
