import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { satori: "src/index.ts" },
  format: ["esm", "cjs"],
  outExtensions: ({ format }) => ({ js: format === "cjs" ? ".js" : ".mjs" }),
  dts: true,
  sourcemap: true,
  clean: true,
});
