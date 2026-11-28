import { existsSync, readFileSync } from "node:fs";
import { parse } from "yaml";
import { DEFAULT_PALETTE, type Palette } from "./sprites.js";

export interface Config {
  palette: Partial<Palette>;
  blockPosition: "top" | "bottom";
}

export function defaultConfig(): Config {
  return { palette: {}, blockPosition: "bottom" };
}

export function loadConfig(yamlPath: string | undefined, inputs: Record<string, string>): Config {
  const cfg = defaultConfig();
  if (yamlPath && existsSync(yamlPath)) {
    try {
      const raw = parse(readFileSync(yamlPath, "utf8")) as {
        palette?: Record<string, string>;
        blockPosition?: string;
      } | null;
      if (raw?.palette && typeof raw.palette === "object") {
        cfg.palette = raw.palette;
      }
      if (raw?.blockPosition === "top" || raw?.blockPosition === "bottom") {
        cfg.blockPosition = raw.blockPosition;
      }
    } catch {
      console.error("pushquest: pushquest.yml is not valid YAML, using defaults");
    }
  }
  const inputPosition = inputs.blockPosition ?? inputs.blockposition;
  if (inputPosition === "top" || inputPosition === "bottom") {
    cfg.blockPosition = inputPosition;
  }
  return cfg;
}

export { DEFAULT_PALETTE };
