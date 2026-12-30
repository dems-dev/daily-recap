import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
    // next-intl imports "next/navigation" without an extension, which plain Node cannot resolve.
    server: { deps: { inline: ["next-intl"] } },
  },
});
