import { describe, expect, it, beforeEach } from "vitest";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { writeGallery, galleryFileNames } from "../scripts/gallery.js";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "pushquest-gal-"));
  return () => rmSync(dir, { recursive: true, force: true });
});

describe("gallery", () => {
  it("writes the three scenario cards as valid svgs", () => {
    const count = writeGallery(dir);
    expect(count).toBe(3);
    expect(readdirSync(dir).sort()).toEqual(galleryFileNames());
    for (const name of readdirSync(dir)) {
      const svg = readFileSync(join(dir, name), "utf8");
      expect(svg).toContain("<svg");
    }
  });

  it("covers the beginning, the deep dungeon and the dark days", () => {
    expect(galleryFileNames()).toEqual(["beginning.svg", "dark-days.svg", "deep-dungeon.svg"]);
  });

  it("renders a veteran card with the strip panels and a dark one with dim torches", () => {
    writeGallery(dir);
    const veteran = readFileSync(join(dir, "deep-dungeon.svg"), "utf8");
    expect(veteran).toContain("Trofei");
    expect(veteran).toContain("Prossima porta");
    const dark = readFileSync(join(dir, "dark-days.svg"), "utf8");
    expect(dark).toContain('data-dim="true"');
    expect(dark).toContain("torce: basse");
  });
});
