import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bds: {
          navy: "#0B2545",
          deep: "#071324",
          blue: "#134074",
          accent: "#B45309",
          gold: "#E8B84B",
        },
      },
      fontFamily: {
        sans: [
          "var(--font-inter)",
          "Inter",
          "var(--font-kalpurush)",
          "Kalpurush",
          "var(--font-noto-bengali)",
          "Noto Serif Bengali",
          "-apple-system",
          "BlinkMacSystemFont",
          "sans-serif",
        ],
        "editorial-en": [
          "var(--font-lora)",
          "Lora",
          "var(--font-kalpurush)",
          "Kalpurush",
          "var(--font-noto-bengali)",
          "Noto Serif Bengali",
          "Georgia",
          "serif",
        ],
        "editorial-bn": [
          "var(--font-kalpurush)",
          "Kalpurush",
          "var(--font-noto-bengali)",
          "Noto Serif Bengali",
          "SutonnyMJ",
          "SutonnyBanglaOMJ",
          "Tiro Bangla",
          "serif",
        ],
      },
      boxShadow: {
        "liquid-light": "0 14px 40px -8px rgba(11, 37, 69, 0.16), 0 4px 14px -2px rgba(11, 37, 69, 0.08), inset 0 1.5px 2px 0 rgba(255, 255, 255, 1)",
        "liquid-dark": "0 24px 50px -12px rgba(0, 0, 0, 0.8), inset 0 1.5px 2px 0 rgba(255, 255, 255, 0.75), inset 0 -1.5px 2px 0 rgba(0, 0, 0, 0.5)",
      },
    },
  },
  plugins: [],
};

export default config;
