import type { Config } from "tailwindcss";
import baseConfig from "./tailwind.config";

const adminConfig: Config = {
  ...baseConfig,
  content: ["./src/app/admin/**/*.{js,ts,jsx,tsx,mdx}"],
  corePlugins: {
    preflight: false,
  },
};

export default adminConfig;
