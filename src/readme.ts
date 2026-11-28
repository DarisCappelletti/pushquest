export const MARKER_START = "<!-- pushquest:start -->";
export const MARKER_END = "<!-- pushquest:end -->";

export function renderBlock(svgPath: string, label: string): string {
  return [
    MARKER_START,
    `<p><img src="${svgPath}" alt="${label}" /></p>`,
    `<p><em>${label}</em></p>`,
    MARKER_END,
  ].join("\n");
}

function withoutMarkers(block: string): string {
  return block
    .split("\n")
    .filter((line) => line.trim() !== MARKER_START && line.trim() !== MARKER_END)
    .join("\n");
}

export function updateReadme(old: string, block: string): string {
  const content = withoutMarkers(block);
  const start = old.indexOf(MARKER_START);
  const end = old.indexOf(MARKER_END);
  const rebuilt = `${MARKER_START}\n${content}\n${MARKER_END}`;
  if (start !== -1 && end !== -1 && end > start) {
    return old.slice(0, start) + rebuilt + old.slice(end + MARKER_END.length);
  }
  const sep = old.endsWith("\n") ? (old.endsWith("\n\n") ? "" : "\n") : "\n\n";
  return old + sep + rebuilt + "\n";
}
