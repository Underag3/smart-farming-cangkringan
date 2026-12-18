import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ivory: "#FFFFFF",
        stone: "#FFFFFF",
        forest: {
          DEFAULT: "#20462B",
          pine: "#1A3822",
          obsidian: "#112617",
          sage: "#2F4032",
        },
        ink: {
          DEFAULT: "#303030",
          muted: "#5C584F",
          sage: "#ADB19F",
        },
        leaf: {
          DEFAULT: "#20462B",
          dark: "#1A3822",
          soft: "#E7E1D4",
        },
        canvas: "#FFFFFF",
        line: "rgba(48, 48, 48, 0.22)",
        soil: "#8D6E63",
      },
      fontFamily: {
        display: [
          '"SF Pro Display"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Inter"',
          '"Helvetica Neue"',
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        serif: [
          '"SF Pro Display"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Inter"',
          '"Helvetica Neue"',
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
        sans: [
          '"SF Pro Text"',
          "-apple-system",
          "BlinkMacSystemFont",
          '"Inter"',
          '"Helvetica Neue"',
          "Helvetica",
          "Arial",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [],
};

export default config;
