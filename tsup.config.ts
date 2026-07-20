import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["bin/sweep.ts"],
  format: ["esm"],
  target: "node18",
  outDir: "dist/bin",
  clean: true,
  splitting: false,
  sourcemap: true,
  banner: {
    js: "#!/usr/bin/env node",
  },
});
