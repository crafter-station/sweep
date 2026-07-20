import { isTTY } from "../utils/env.js";

export type OutputFormat = "json" | "human";

export interface GlobalFlags {
  json?: boolean;
  quiet?: boolean;
}

/** JSON when asked for or when piped; otherwise the human report. */
export function resolveFormat(flags: GlobalFlags): OutputFormat {
  if (flags.json) return "json";
  return isTTY() ? "human" : "json";
}
