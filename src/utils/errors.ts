import chalk from "chalk";
import type { OutputFormat } from "../output/format.js";

export class CLIError extends Error {
  public readonly exitCode: number;
  public readonly hint?: string;

  constructor(message: string, opts?: { exitCode?: number; hint?: string }) {
    super(message);
    this.name = "CLIError";
    this.exitCode = opts?.exitCode ?? 1;
    this.hint = opts?.hint;
  }
}

export function handleError(error: unknown, format: OutputFormat): never {
  const message = error instanceof Error ? error.message : String(error);

  if (format === "json") {
    const code = error instanceof CLIError ? "cli_error" : "unexpected_error";
    process.stdout.write(`${JSON.stringify({ error: { code, message } })}\n`);
  } else {
    console.error(`\n  ${chalk.red("error")} ${message}`);
    if (error instanceof CLIError && error.hint) {
      console.error(`  ${chalk.dim(error.hint)}`);
    }
    console.error();
  }

  process.exit(error instanceof CLIError ? error.exitCode : 1);
}
