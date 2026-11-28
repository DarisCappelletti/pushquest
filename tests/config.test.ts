import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("returns defaults when the file is missing", () => {
    const cfg = loadConfig(undefined, {});
    expect(cfg.blockPosition).toBe("bottom");
    expect(Object.keys(cfg.palette)).toHaveLength(0);
  });

  it("overrides the palette from pushquest.yml", () => {
    const dir = mkdtempSync(join(tmpdir(), "pushquest-cfg-"));
    const path = join(dir, "pushquest.yml");
    writeFileSync(path, 'palette:\n  wall: "#123456"\n');
    const cfg = loadConfig(path, {});
    expect(cfg.palette.wall).toBe("#123456");
  });

  it("reads blockPosition from action inputs", () => {
    const cfg = loadConfig(undefined, { blockPosition: "top" });
    expect(cfg.blockPosition).toBe("top");
  });
});
