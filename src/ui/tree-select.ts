import { emitKeypressEvents, type Key } from "node:readline";
import chalk from "chalk";
import { humanSize } from "../core/format.js";
import {
  projectState,
  selectedBytes,
  selectedCandidates,
  type TreeProject,
} from "../core/group.js";
import type { SizedCandidate } from "../core/scan.js";

export interface TreeSelectResult {
  cancelled: boolean;
  selected: SizedCandidate[];
}

type Row =
  | { type: "project"; project: TreeProject }
  | { type: "artifact"; project: TreeProject; artifactIndex: number };

const HIDE_CURSOR = "\x1b[?25l";
const SHOW_CURSOR = "\x1b[?25h";
const CLEAR_DOWN = "\x1b[0J";

/**
 * Interactive project tree. Arrow keys move, space toggles, left/right
 * collapse/expand, `a` toggles all, enter confirms, q/esc cancels. Renders in
 * place by moving the cursor up and clearing on each keystroke, and scrolls a
 * viewport when the tree is taller than the terminal.
 */
export interface TreeSelectStreams {
  input?: NodeJS.ReadStream;
  output?: NodeJS.WriteStream;
}

export function treeSelect(
  root: string,
  projects: TreeProject[],
  totalBytes: number,
  streams: TreeSelectStreams = {},
): Promise<TreeSelectResult> {
  const stdin = streams.input ?? process.stdin;
  const stdout = streams.output ?? process.stdout;

  return new Promise((resolve) => {
    let cursor = 0;
    let scroll = 0;
    let prevLines = 0;

    function visibleRows(): Row[] {
      const rows: Row[] = [];
      for (const project of projects) {
        rows.push({ type: "project", project });
        if (project.expanded) {
          project.artifacts.forEach((_, artifactIndex) => {
            rows.push({ type: "artifact", project, artifactIndex });
          });
        }
      }
      return rows;
    }

    function projectRowIndex(rows: Row[], project: TreeProject): number {
      return rows.findIndex(
        (r) => r.type === "project" && r.project === project,
      );
    }

    function cols(): number {
      return Math.max(40, stdout.columns ?? 80);
    }

    function viewportHeight(): number {
      // Reserve lines for header (2), spacer + hints (3).
      return Math.max(3, (stdout.rows ?? 24) - 6);
    }

    function fitName(name: string, width: number): string {
      if (name.length <= width) return name.padEnd(width);
      if (width <= 1) return "…";
      return `${name.slice(0, width - 1)}…`;
    }

    function renderProjectRow(project: TreeProject, isCursor: boolean): string {
      const state = projectState(project);
      const box =
        state === "all"
          ? chalk.green("[x]")
          : state === "some"
            ? chalk.yellow("[~]")
            : chalk.dim("[ ]");
      const arrow = project.expanded ? "▾" : "▸";
      const size = humanSize(project.bytes).padStart(9);
      const pointer = isCursor ? chalk.cyan("❯ ") : "  ";
      const nameWidth = cols() - 19;
      const name = fitName(project.name, nameWidth);
      const styledName = isCursor ? chalk.bold(name) : name;
      return `${pointer}${box} ${arrow} ${styledName}  ${chalk.cyan(size)}`;
    }

    function renderArtifactRow(
      project: TreeProject,
      artifactIndex: number,
      isCursor: boolean,
    ): string {
      const artifact = project.artifacts[artifactIndex];
      if (!artifact) return "";
      const box = artifact.selected ? chalk.green("[x]") : chalk.dim("[ ]");
      const size = humanSize(artifact.candidate.bytes).padStart(9);
      const pointer = isCursor ? chalk.cyan("❯ ") : "  ";
      const nameWidth = cols() - 21;
      const name = fitName(artifact.label, nameWidth);
      const styledName =
        artifact.candidate.group === "build-output"
          ? chalk.yellow(name)
          : isCursor
            ? chalk.white(name)
            : chalk.dim(name);
      return `${pointer}    ${box} ${styledName}  ${chalk.cyan(size)}`;
    }

    function render(): void {
      const rows = visibleRows();
      if (cursor >= rows.length) cursor = rows.length - 1;
      if (cursor < 0) cursor = 0;

      const height = viewportHeight();
      if (cursor < scroll) scroll = cursor;
      if (cursor >= scroll + height) scroll = cursor - height + 1;
      if (scroll < 0) scroll = 0;

      const selBytes = selectedBytes(projects);
      const selCount = selectedCandidates(projects).length;
      const lines: string[] = [];

      lines.push(`  ${chalk.bold("sweep")}  ${chalk.dim(root)}`);
      lines.push(
        `  ${chalk.dim("reclaimable")} ${humanSize(totalBytes)}    ${chalk.green("selected")} ${chalk.bold(humanSize(selBytes))} ${chalk.dim(`(${selCount})`)}`,
      );

      const windowRows = rows.slice(scroll, scroll + height);
      windowRows.forEach((row, i) => {
        const index = scroll + i;
        const isCursor = index === cursor;
        if (row.type === "project") {
          lines.push(renderProjectRow(row.project, isCursor));
        } else {
          lines.push(
            renderArtifactRow(row.project, row.artifactIndex, isCursor),
          );
        }
      });

      const more: string[] = [];
      if (scroll > 0) more.push("↑ more above");
      if (scroll + height < rows.length) more.push("↓ more below");
      lines.push(more.length ? `  ${chalk.dim(more.join("   "))}` : "");
      lines.push(
        `  ${chalk.dim("↑/↓ move  space toggle  ←/→ fold  a all  enter delete  q quit")}`,
      );

      const output = lines.join("\n");
      if (prevLines > 0) {
        stdout.write(`\x1b[${prevLines}A\r${CLEAR_DOWN}`);
      } else {
        stdout.write(`\r${CLEAR_DOWN}`);
      }
      stdout.write(output);
      prevLines = lines.length - 1;
    }

    function toggleRow(row: Row): void {
      if (row.type === "project") {
        const target = projectState(row.project) !== "all";
        for (const artifact of row.project.artifacts) {
          artifact.selected = target;
        }
      } else {
        const artifact = row.project.artifacts[row.artifactIndex];
        if (artifact) artifact.selected = !artifact.selected;
      }
    }

    function toggleAll(): void {
      const anyUnselected = projects.some((p) =>
        p.artifacts.some((a) => !a.selected),
      );
      for (const project of projects) {
        for (const artifact of project.artifacts) {
          artifact.selected = anyUnselected;
        }
      }
    }

    function cleanup(): void {
      stdin.removeListener("keypress", onKey);
      if (stdin.isTTY) stdin.setRawMode(false);
      stdin.pause();
      stdout.write(`\n${SHOW_CURSOR}`);
    }

    function finish(cancelled: boolean): void {
      render();
      cleanup();
      resolve({
        cancelled,
        selected: cancelled ? [] : selectedCandidates(projects),
      });
    }

    function onKey(_str: string | undefined, key: Key | undefined): void {
      if (!key) return;
      const rows = visibleRows();
      const row = rows[cursor];

      if (key.ctrl && key.name === "c") {
        finish(true);
        return;
      }

      switch (key.name) {
        case "up":
        case "k":
          cursor -= 1;
          break;
        case "down":
        case "j":
          cursor += 1;
          break;
        case "space":
          if (row) toggleRow(row);
          break;
        case "right":
        case "l":
          if (row?.type === "project") row.project.expanded = true;
          break;
        case "left":
        case "h":
          if (row?.type === "project" && row.project.expanded) {
            row.project.expanded = false;
          } else if (row?.type === "artifact") {
            row.project.expanded = false;
            cursor = projectRowIndex(visibleRows(), row.project);
          }
          break;
        case "a":
          toggleAll();
          break;
        case "return":
        case "enter":
          finish(false);
          return;
        case "escape":
        case "q":
          finish(true);
          return;
        default:
          return;
      }

      render();
    }

    emitKeypressEvents(stdin);
    if (stdin.isTTY) stdin.setRawMode(true);
    stdin.resume();
    stdout.write(HIDE_CURSOR);
    stdin.on("keypress", onKey);
    render();
  });
}
