import { rm, stat } from "node:fs/promises";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { buildActiveCategories } from "../core/categories.js";
import { groupByProject } from "../core/group.js";
import { type SizedCandidate, scan } from "../core/scan.js";
import { dirSize, mapWithConcurrency } from "../core/size.js";
import { type OutputFormat, resolveFormat } from "../output/format.js";
import { printJson } from "../output/json.js";
import { printFreed, printNothing, printReport } from "../output/report.js";
import { clearStatus, status } from "../ui/status.js";
import { treeSelect } from "../ui/tree-select.js";
import { confirm } from "../utils/confirm.js";
import { isTTY } from "../utils/env.js";
import { CLIError } from "../utils/errors.js";

export interface CleanOptions {
  dryRun?: boolean;
  yes?: boolean;
  skip: string[];
  only?: string[];
  buildOutput: boolean;
  interactive: boolean;
  minSize?: number;
  json?: boolean;
  quiet?: boolean;
}

interface DeleteResult {
  freedBytes: number;
  deleted: number;
  failures: { path: string; error: string }[];
}

const SIZE_CONCURRENCY = 24;

export async function runClean(
  pathArg: string | undefined,
  options: CleanOptions,
): Promise<void> {
  const format = resolveFormat(options);
  const root = resolve(pathArg ?? ".");

  await assertExists(root);
  guardDangerousRoot(root, options);

  const active = buildActiveCategories({
    skip: options.skip,
    only: options.only,
    buildOutput: options.buildOutput,
  });

  status(`scanning ${root} ...`, options.quiet);
  const candidates = await scan(root, active);
  clearStatus(options.quiet);

  if (candidates.length === 0) {
    emitEmpty(format, root, options.dryRun ?? false);
    return;
  }

  status(`sizing ${candidates.length} folders ...`, options.quiet);
  const sized = await mapWithConcurrency(
    candidates,
    SIZE_CONCURRENCY,
    async (c): Promise<SizedCandidate> => ({
      ...c,
      bytes: await dirSize(c.path),
    }),
  );
  clearStatus(options.quiet);

  const minBytes = (options.minSize ?? 0) * 1024 * 1024;
  const items = sized
    .filter((c) => c.bytes >= minBytes)
    .sort((a, b) => b.bytes - a.bytes);

  if (items.length === 0) {
    emitEmpty(format, root, options.dryRun ?? false);
    return;
  }

  const totalBytes = items.reduce((sum, c) => sum + c.bytes, 0);

  // Interactive tree: default when there is a real TTY and we are actually
  // going to delete (not a dry run, not an unattended --yes, not JSON).
  const canInteract =
    format === "human" &&
    options.interactive &&
    !options.dryRun &&
    !options.yes &&
    isTTY() &&
    Boolean(process.stdin.isTTY);

  if (canInteract) {
    const projects = groupByProject(root, items);
    const { cancelled, selected } = await treeSelect(
      root,
      projects,
      totalBytes,
    );
    if (cancelled) {
      console.log("  aborted.\n");
      return;
    }
    if (selected.length === 0) {
      console.log("  nothing selected.\n");
      return;
    }
    const result = await deleteItems(selected, options.quiet);
    printFreed(result.freedBytes, result.deleted);
    reportFailures(result);
    return;
  }

  // Non-interactive preview. In JSON mode, skip it when we will delete right
  // away so scripts receive a single result object instead of two documents.
  const jsonWillDelete = format === "json" && options.yes && !options.dryRun;
  if (format === "human") {
    printReport(items, totalBytes);
  } else if (!jsonWillDelete) {
    printJson({
      root,
      dryRun: Boolean(options.dryRun),
      totalBytes,
      count: items.length,
      items: items.map(({ path, name, group, bytes }) => ({
        path,
        name,
        group,
        bytes,
      })),
    });
  }

  if (options.dryRun) {
    if (format === "human") console.log("  (dry run, nothing deleted)\n");
    return;
  }

  // Confirmation is only possible on a human TTY; in JSON or non-interactive
  // mode we require --yes and otherwise stop after the preview, so sweep never
  // hangs waiting for input and never emits a second document.
  if (!options.yes) {
    if (format === "human" && isTTY()) {
      const ok = await confirm("delete all of the above?");
      if (!ok) {
        console.log("  aborted.\n");
        return;
      }
    } else {
      return;
    }
  }

  const result = await deleteItems(items, options.quiet);

  if (format === "json") {
    printJson({
      root,
      dryRun: false,
      freedBytes: result.freedBytes,
      deleted: result.deleted,
      failed: result.failures.length,
      failures: result.failures,
    });
  } else {
    printFreed(result.freedBytes, result.deleted);
    reportFailures(result);
  }
}

async function deleteItems(
  items: SizedCandidate[],
  quiet?: boolean,
): Promise<DeleteResult> {
  let freedBytes = 0;
  let deleted = 0;
  const failures: { path: string; error: string }[] = [];

  for (const item of items) {
    status(`deleting ${item.path} ...`, quiet);
    try {
      await rm(item.path, { recursive: true, force: true });
      freedBytes += item.bytes;
      deleted += 1;
    } catch (error) {
      failures.push({
        path: item.path,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }
  clearStatus(quiet);

  return { freedBytes, deleted, failures };
}

function reportFailures(result: DeleteResult): void {
  if (result.failures.length > 0) {
    console.error(
      `  ${result.failures.length} folder(s) could not be deleted.\n`,
    );
  }
}

async function assertExists(root: string): Promise<void> {
  try {
    const st = await stat(root);
    if (!st.isDirectory()) {
      throw new CLIError(`not a directory: ${root}`);
    }
  } catch (error) {
    if (error instanceof CLIError) throw error;
    throw new CLIError(`no such directory: ${root}`);
  }
}

function guardDangerousRoot(root: string, options: CleanOptions): void {
  const dangerous = root === "/" || root === homedir();
  if (dangerous && options.yes && !options.dryRun) {
    throw new CLIError(`refusing to run with --yes on ${root}`, {
      hint: "run without --yes to review the list first",
    });
  }
}

function emitEmpty(format: OutputFormat, root: string, dryRun: boolean): void {
  if (format === "json") {
    printJson({ root, dryRun, totalBytes: 0, count: 0, items: [] });
  } else {
    printNothing();
  }
}
