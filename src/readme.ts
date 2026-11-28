export const MARKER_START = "<!-- pushquest:start -->";
export const MARKER_END = "<!-- pushquest:end -->";

export function renderBlock(svgPath: string, label: string, repoUrl?: string): string {
  const img = `<img src="${svgPath}" alt="${label}" />`;
  const imgLine = repoUrl ? `<p><a href="${repoUrl}">${img}</a></p>` : `<p>${img}</p>`;
  const repoLine = repoUrl ? `\n<p><a href="${repoUrl}">🔗 ${repoUrl.replace(/^https:\/\//, "")}</a></p>` : "";
  return [MARKER_START, imgLine, `<p><em>${label}</em></p>${repoLine}`, MARKER_END].join("\n");
}

function withoutMarkers(block: string): string {
  return block
    .split("\n")
    .filter((line) => line.trim() !== MARKER_START && line.trim() !== MARKER_END)
    .join("\n");
}

export type BlockPosition = "top" | "bottom";

export function updateReadme(old: string, block: string, position: BlockPosition = "bottom"): string {
  const content = withoutMarkers(block);
  const start = old.indexOf(MARKER_START);
  const end = old.indexOf(MARKER_END);
  const rebuilt = `${MARKER_START}\n${content}\n${MARKER_END}`;
  if (start !== -1 && end !== -1 && end > start) {
    return old.slice(0, start) + rebuilt + old.slice(end + MARKER_END.length);
  }
  if (position === "top") {
    const lines = old.split("\n");
    let lastHeading = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith("#")) lastHeading = i;
    }
    if (lastHeading !== -1) {
      lines.splice(lastHeading + 1, 0, "", rebuilt);
      return lines.join("\n");
    }
  }
  const sep = old.endsWith("\n") ? (old.endsWith("\n\n") ? "" : "\n") : "\n\n";
  return old + sep + rebuilt + "\n";
}
