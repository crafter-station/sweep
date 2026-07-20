import { hasNoColor, isTTY } from "../utils/env.js";

const CLEAR_LINE = "\r\x1b[2K";

/**
 * Minimal single-line status printed to stderr. No dependency on a spinner
 * library; it just rewrites the line while a TTY is attached and stays quiet
 * otherwise so JSON output on stdout is never polluted.
 */
export function status(message: string, quiet = false): void {
  if (quiet || !isTTY()) return;
  process.stderr.write(`${CLEAR_LINE}${message}`);
}

export function clearStatus(quiet = false): void {
  if (quiet || !isTTY()) return;
  process.stderr.write(CLEAR_LINE);
}

export function noColorRequested(): boolean {
  return hasNoColor();
}
