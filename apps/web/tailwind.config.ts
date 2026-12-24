import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        vault: {
          50: "#f3f7f6",
          100: "#e0ece9",
          200: "#c2dad5",
          500: "#2b6b62",
          600: "#1f554e",
          700: "#18443e",
          900: "#0f2c28",
        },
        amberwarm: {
          50: "#fef9ef",
          100: "#fdf0d5",
          500: "#d97706",
          600: "#b45309",
        },
      },
    },
  },
  plugins: [],
};

export default config;
