import chalk from "chalk";
import type { Group } from "../core/categories.js";
import { humanSize } from "../core/format.js";

export interface SizedCandidate {
  path: string;
  name: string;
  group: Group;
  bytes: number;
}

/** Human-readable listing: largest first, build output flagged in yellow. */
export function printReport(items: SizedCandidate[], totalBytes: number): void {
  console.log();
  for (const item of items) {
    const size = humanSize(item.bytes).padStart(10);
    const path =
      item.group === "build-output" ? chalk.yellow(item.path) : item.path;
    console.log(`  ${chalk.cyan(size)}  ${path}`);
  }

  console.log();
  console.log(
    `  ${chalk.bold("total:")} ${chalk.bold(humanSize(totalBytes))} across ${items.length} folder${items.length === 1 ? "" : "s"}`,
  );

  const hasBuildOutput = items.some((i) => i.group === "build-output");
  if (hasBuildOutput) {
    console.log(
      `  ${chalk.yellow("note:")} ${chalk.dim("yellow = build output; disable with --no-build-output if any are not regenerable")}`,
    );
  }
  console.log();
}

export function printFreed(freedBytes: number, count: number): void {
  console.log(
    `  ${chalk.green("freed")} ${chalk.bold(humanSize(freedBytes))} across ${count} folder${count === 1 ? "" : "s"}\n`,
  );
}

export function printNothing(): void {
  console.log(`\n  ${chalk.dim("nothing to clean.")}\n`);
}
