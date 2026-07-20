import chalk from "chalk";
import { isTTY } from "../utils/env.js";

const SWEEP_ASCII = [
  "  ███████╗██╗    ██╗███████╗███████╗██████╗ ",
  "  ██╔════╝██║    ██║██╔════╝██╔════╝██╔══██╗",
  "  ███████╗██║ █╗ ██║█████╗  █████╗  ██████╔╝",
  "  ╚════██║██║███╗██║██╔══╝  ██╔══╝  ██╔═══╝ ",
  "  ███████║╚███╔███╔╝███████╗███████╗██║     ",
  "  ╚══════╝ ╚══╝╚══╝ ╚══════╝╚══════╝╚═╝     ",
].join("\n");

export function getBrandingText(version: string): string {
  if (!isTTY()) return "";
  return `\n${chalk.cyan(SWEEP_ASCII)}\n  ${chalk.dim(`v${version}  ·  reclaim disk space`)}\n`;
}
