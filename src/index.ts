import { Command, Option } from "commander";
import { createCategoriesCommand } from "./commands/categories.js";
import { type CleanOptions, runClean } from "./commands/clean.js";
import { type GlobalFlags, resolveFormat } from "./output/format.js";
import { getBrandingText } from "./ui/branding.js";
import { isTTY } from "./utils/env.js";
import { handleError } from "./utils/errors.js";

const VERSION = "0.1.0";

function collect(value: string, previous: string[]): string[] {
  return previous.concat(
    value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean),
  );
}

export function createProgram(): Command {
  const program = new Command("sweep")
    .version(VERSION, "-v, --version")
    .description(
      "Recursively find and delete regenerable dev artifacts to reclaim disk space.",
    )
    .argument("[path]", "Directory to sweep (defaults to current directory)")
    .option("-n, --dry-run", "List what would be deleted, delete nothing")
    .option("-y, --yes", "Delete without asking for confirmation")
    .option(
      "-s, --skip <name>",
      "Skip a category (repeatable, comma-separated)",
      collect,
      [],
    )
    .option(
      "--only <name>",
      "Only these categories (repeatable, comma-separated)",
      collect,
      [],
    )
    .option("--no-build-output", "Keep dist/build/out/coverage folders")
    .option(
      "--no-interactive",
      "Skip the tree selector, list and confirm instead",
    )
    .addOption(
      new Option(
        "--min-size <mb>",
        "Only include folders at least this many MB",
      ).argParser((v) => Number.parseFloat(v)),
    )
    .option("--json", "Output as JSON (default when piped)")
    .option("-q, --quiet", "Suppress progress output")
    .addHelpText(
      "after",
      `
Examples:
  sweep                      Open the interactive tree for the current directory
  sweep ~/code               Pick what to delete from a project tree
  sweep -n ~/code            Dry run, delete nothing
  sweep -y ~/code/project    Delete everything found, no prompts
  sweep --no-interactive .   List and confirm instead of the tree
  sweep --no-build-output .  Keep dist/build/out, clean everything else
  sweep --only node_modules  Only sweep node_modules
  sweep --min-size 100 ~/code   Only folders >= 100 MB
  sweep --json ~/code        Machine-readable output for scripts/agents
  sweep categories           List the categories sweep knows about`,
    );

  program.addCommand(createCategoriesCommand());

  program.action(async (pathArg: string | undefined) => {
    const opts = program.opts();
    if (isTTY() && !opts.json && !opts.quiet) {
      process.stderr.write(getBrandingText(VERSION));
    }

    const cleanOptions: CleanOptions = {
      dryRun: opts.dryRun,
      yes: opts.yes,
      skip: opts.skip ?? [],
      only: (opts.only ?? []).length > 0 ? opts.only : undefined,
      buildOutput: opts.buildOutput,
      interactive: opts.interactive,
      minSize: opts.minSize,
      json: opts.json,
      quiet: opts.quiet,
    };

    await runClean(pathArg, cleanOptions);
  });

  return program;
}

export async function run(argv?: string[]): Promise<void> {
  const program = createProgram();
  try {
    await program.parseAsync(argv ?? process.argv);
  } catch (error) {
    const flags = program.opts() as GlobalFlags;
    handleError(error, resolveFormat(flags));
  }
}
