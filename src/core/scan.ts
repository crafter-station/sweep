import type { Dirent } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { ActiveCategories, Group } from "./categories.js";

export interface Candidate {
  path: string;
  name: string;
  group: Group;
}

export interface SizedCandidate extends Candidate {
  bytes: number;
}

/**
 * Walk `root` and collect every directory that matches an active category.
 *
 * Matched directories are never descended into, so a `node_modules` nested
 * inside another `node_modules` is not reported twice. `.git` is always
 * skipped. Guarded categories are only collected when their marker proves what
 * they are; otherwise the walker descends into them normally.
 */
export async function scan(
  root: string,
  active: ActiveCategories,
): Promise<Candidate[]> {
  const found: Candidate[] = [];

  async function walk(dir: string): Promise<void> {
    let entries: Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }

    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const name = entry.name;
      if (name === ".git") continue;

      const full = join(dir, name);
      const category = active.match(name);

      if (!category) {
        await walk(full);
        continue;
      }

      if (category.group === "guarded") {
        if (category.qualifies(full)) {
          found.push({ path: full, name, group: category.group });
        } else {
          // Same name, but not a real artifact folder. Keep looking inside.
          await walk(full);
        }
        continue;
      }

      // cache / build-output: matched, prune (do not descend).
      found.push({ path: full, name, group: category.group });
    }
  }

  await walk(root);
  return found;
}
