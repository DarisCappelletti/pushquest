import { describe, expect, it } from "vitest";
import { MARKER_START, MARKER_END, renderBlock, updateReadme } from "../src/readme.js";

describe("updateReadme", () => {
  it("appends the block when markers are missing", () => {
    const out = updateReadme("# Ciao\n", "BLOCCO");
    expect(out).toContain("# Ciao");
    expect(out).toContain("BLOCCO");
    expect(out.trimEnd().endsWith(MARKER_END)).toBe(true);
  });

  it("replaces only the content between existing markers", () => {
    const readme = `# Ciao\n\n${MARKER_START}\nvecchio\n${MARKER_END}\n\nfine`;
    const out = updateReadme(readme, "nuovo");
    expect(out).toContain("nuovo");
    expect(out).not.toContain("vecchio");
    expect(out).toContain("# Ciao");
    expect(out).toContain("fine");
    expect(out.match(/pushquest:start/g)).toHaveLength(1);
  });

  it("is idempotent for the same block", () => {
    const block = renderBlock("pushquest.svg?v=abc", "map 34%");
    const once = updateReadme("# Ciao\n", block);
    const twice = updateReadme(once, block);
    expect(twice).toBe(once);
  });
});
