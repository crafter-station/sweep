import chalk from "chalk";
import { Command } from "commander";
import {
  BUILD_OUTPUT_CATEGORIES,
  CACHE_CATEGORIES,
  GUARDED_CATEGORIES,
} from "../core/categories.js";
import { type GlobalFlags, resolveFormat } from "../output/format.js";
import { printJson } from "../output/json.js";

export function createCategoriesCommand(): Command {
  return new Command("categories")
    .description("List the artifact categories sweep knows about")
    .action((_opts: unknown, command: Command) => {
      const globals = (command.parent?.opts() ?? {}) as GlobalFlags;
      const format = resolveFormat(globals);

      if (format === "json") {
        printJson({
          cache: CACHE_CATEGORIES,
          buildOutput: BUILD_OUTPUT_CATEGORIES,
          guarded: GUARDED_CATEGORIES.map(({ name, group, note }) => ({
            name,
            group,
            note,
          })),
        });
        return;
      }

      printGroup("Always deleted (install/build caches)", CACHE_CATEGORIES);
      printGroup(
        "Build output (deleted by default, --no-build-output to keep)",
        BUILD_OUTPUT_CATEGORIES,
      );
      printGroup(
        "Guarded (only when a marker file proves what they are)",
        GUARDED_CATEGORIES,
      );
      console.log();
    });
}

function printGroup(
  title: string,
  entries: { name: string; note: string }[],
): void {
  console.log(`\n  ${chalk.bold(title)}\n`);
  const width = Math.max(...entries.map((e) => e.name.length));
  for (const entry of entries) {
    console.log(
      `  ${chalk.cyan(entry.name.padEnd(width))}  ${chalk.dim(entry.note)}`,
    );
  }
}
