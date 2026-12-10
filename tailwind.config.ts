import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

/**
 * Shared dynamic palette scale bound 100% to CSS custom properties in
 * `src/styles/theme.css`. Changing `--palette-*` in `theme.css` updates
 * every Tailwind utility (including `/opacity` modifiers) across the entire app.
 */
const dynamicBrandScale = {
  50: "rgb(var(--palette-50) / <alpha-value>)",
  100: "rgb(var(--palette-100) / <alpha-value>)",
  200: "rgb(var(--palette-200) / <alpha-value>)",
  300: "rgb(var(--palette-300) / <alpha-value>)",
  400: "rgb(var(--palette-400) / <alpha-value>)",
  500: "rgb(var(--palette-500) / <alpha-value>)",
  600: "rgb(var(--palette-600) / <alpha-value>)",
  700: "rgb(var(--palette-700) / <alpha-value>)",
  800: "rgb(var(--palette-800) / <alpha-value>)",
  900: "rgb(var(--palette-900) / <alpha-value>)",
  950: "rgb(var(--palette-950) / <alpha-value>)",
};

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
        sans: ["var(--font-en)", "var(--font-fa)", "system-ui", "sans-serif"],
        fa: ["var(--font-fa)", "var(--font-en)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        amethyst: dynamicBrandScale,
        brand: dynamicBrandScale,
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
          foreground: "rgb(var(--color-brand-foreground) / <alpha-value>)",
        },
        border: "rgb(var(--color-border-default) / <alpha-value>)",
        status: {
          success: "rgb(var(--color-status-success) / <alpha-value>)",
          warning: "rgb(var(--color-status-warning) / <alpha-value>)",
          error: "rgb(var(--color-status-error) / <alpha-value>)",
          info: "rgb(var(--color-status-info) / <alpha-value>)",
        },
      },
      borderRadius: {
        xl: "var(--radius-xl)",
        lg: "var(--radius-lg)",
        md: "var(--radius-md)",
        sm: "var(--radius-sm)",
      },
      boxShadow: {
        "amethyst-glow": "var(--shadow-brand-glow)",
        "brand-glow": "var(--shadow-brand-glow)",
        "glass-dark": "var(--shadow-glass-dark)",
        "glass-light": "var(--shadow-glass-light)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
