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

  it("inserts after the last heading when position is top", () => {
    const readme = "# Titolo\n\ntesto sotto\n";
    const out = updateReadme(readme, "BLOCCO", "top");
    expect(out.indexOf("BLOCCO")).toBeGreaterThan(0);
    expect(out.indexOf("BLOCCO")).toBeLessThan(out.indexOf("testo sotto"));
    expect(out.startsWith("# Titolo")).toBe(true);
  });

  it("is idempotent for the same block", () => {
    const block = renderBlock("pushquest.svg?v=abc", "map 34%");
    const once = updateReadme("# Ciao\n", block);
    const twice = updateReadme(once, block);
    expect(twice).toBe(once);
  });
});

describe("renderBlock", () => {
  it("links the card to the repository when a repo url is given", () => {
    const block = renderBlock("pushquest.svg?v=abc", "Pushquest", "https://github.com/octo/pushquest");
    expect(block).toContain('<a href="https://github.com/octo/pushquest"><img');
    expect(block).toContain('>🔗 github.com/octo/pushquest</a>');
  });

  it("stays plain without a repo url", () => {
    const block = renderBlock("pushquest.svg?v=abc", "Pushquest");
    expect(block).not.toContain("<a ");
  });
});
