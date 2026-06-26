import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/app/**/*.{ts,tsx}", "./src/components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        sage: {
          50: "#f3f6f1",
          100: "#e2e9dd",
          200: "#c9d8c0",
          500: "#7f9674",
          700: "#53664d",
          800: "#3f503b"
        },
        mist: {
          50: "#f3f6f7",
          100: "#dce8ea",
          200: "#c0d3d7",
          500: "#71939d",
          700: "#4d6871",
          800: "#374d54"
        }
      }
    }
  },
  plugins: []
};

export default config;
