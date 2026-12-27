import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./test/setup.ts"],
    fileParallelism: false,
    // Password hashing is slow on purpose.
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
