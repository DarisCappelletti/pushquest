import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

describe("scaffold", () => {
  it("has an action.yml running node20 on dist/index.cjs", () => {
    const yml = readFileSync("action.yml", "utf8");
    expect(yml).toContain("using: 'node20'");
    expect(yml).toContain("main: 'dist/index.cjs'");
  });
});
