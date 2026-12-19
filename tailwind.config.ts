import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: { colors: { ink: "#090c12", panel: "#11161e", line: "#202832", muted: "#8c96a6", lime: "#c7f36b", cyan: "#63e6d7", danger: "#ff7b82" }, fontFamily: { sans: ["Arial", "Helvetica", "sans-serif"] } } },
  plugins: [],
} satisfies Config;
