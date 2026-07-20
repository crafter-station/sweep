import { basename, relative, sep } from "node:path";
import type { SizedCandidate } from "./scan.js";

export interface TreeArtifact {
  candidate: SizedCandidate;
  /** Path of the artifact relative to its project directory. */
  label: string;
  selected: boolean;
}

export interface TreeProject {
  name: string;
  bytes: number;
  artifacts: TreeArtifact[];
  expanded: boolean;
}

/**
 * Group sized candidates into a project tree. The project is the first path
 * segment below `root`; artifacts found directly in `root` are grouped under
 * the root directory's own name.
 *
 * Build output (dist/build/out/coverage) starts unselected so a bulk cleanup
 * never removes potentially non-regenerable output without an explicit choice.
 */
export function groupByProject(
  root: string,
  items: SizedCandidate[],
): TreeProject[] {
  const rootName = basename(root) || root;
  const byProject = new Map<string, TreeArtifact[]>();

  for (const candidate of items) {
    const rel = relative(root, candidate.path);
    const parts = rel.split(sep);
    const isNested = parts.length > 1;
    const project = isNested ? (parts[0] as string) : rootName;
    const label = isNested ? parts.slice(1).join("/") : (parts[0] as string);

    const artifacts = byProject.get(project) ?? [];
    artifacts.push({
      candidate,
      label,
      selected: candidate.group !== "build-output",
    });
    byProject.set(project, artifacts);
  }

  const projects: TreeProject[] = [];
  for (const [name, artifacts] of byProject) {
    artifacts.sort((a, b) => b.candidate.bytes - a.candidate.bytes);
    projects.push({
      name,
      artifacts,
      bytes: artifacts.reduce((sum, a) => sum + a.candidate.bytes, 0),
      expanded: false,
    });
  }
  projects.sort((a, b) => b.bytes - a.bytes);

  return projects;
}

export type ProjectState = "all" | "some" | "none";

export function projectState(project: TreeProject): ProjectState {
  const selected = project.artifacts.filter((a) => a.selected).length;
  if (selected === 0) return "none";
  if (selected === project.artifacts.length) return "all";
  return "some";
}

export function selectedCandidates(projects: TreeProject[]): SizedCandidate[] {
  const out: SizedCandidate[] = [];
  for (const project of projects) {
    for (const artifact of project.artifacts) {
      if (artifact.selected) out.push(artifact.candidate);
    }
  }
  return out;
}

export function selectedBytes(projects: TreeProject[]): number {
  let total = 0;
  for (const project of projects) {
    for (const artifact of project.artifacts) {
      if (artifact.selected) total += artifact.candidate.bytes;
    }
  }
  return total;
}
