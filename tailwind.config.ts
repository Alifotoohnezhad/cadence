import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
    "./src/features/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "var(--font-vazirmatn)", "system-ui", "sans-serif"],
        fa: ["var(--font-vazirmatn)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
      colors: {
        amethyst: {
          50: "#F2E9FF",
          100: "#E7D8FF",
          200: "#D1B8FF",
          300: "#B996F5",
          400: "#9D71E8",
          500: "#834EE0",
          600: "#6A2FC8",
          700: "#3B1E78",
          800: "#25134D",
          900: "#140C33",
          950: "#0B0720",
        },
        background: "rgb(var(--color-bg-canvas) / <alpha-value>)",
        sidebar: "rgb(var(--color-bg-sidebar) / <alpha-value>)",
        foreground: "rgb(var(--color-text-primary) / <alpha-value>)",
        muted: {
          DEFAULT: "rgb(var(--color-bg-subtle) / <alpha-value>)",
          foreground: "rgb(var(--color-text-secondary) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "rgb(var(--color-brand-primary) / <alpha-value>)",
          accent: "rgb(var(--color-brand-accent) / <alpha-value>)",
          foreground: "#FFFFFF",
        },
        border: "rgb(var(--color-border-default) / <alpha-value>)",
        status: {
          success: "#22C55E",
          warning: "#F59E0B",
          error: "#EF4444",
          info: "#3B82F6",
        },
      },
      borderRadius: {
        xl: "16px",
        lg: "12px",
        md: "8px",
        sm: "6px",
      },
      boxShadow: {
        "amethyst-glow": "0 6px 20px rgba(106, 47, 200, 0.42)",
        "glass-dark": "0 12px 32px rgba(7, 4, 20, 0.45)",
        "glass-light": "0 8px 24px rgba(37, 19, 77, 0.08)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
