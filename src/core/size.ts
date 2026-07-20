import { execFile } from "node:child_process";
import type { Dirent } from "node:fs";
import { lstat, readdir } from "node:fs/promises";
import { platform } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

/**
 * Disk usage of a directory in bytes. Uses `du -sk` on POSIX for speed and
 * falls back to a JS walker on Windows or if `du` is unavailable.
 */
export async function dirSize(path: string): Promise<number> {
  if (platform() !== "win32") {
    try {
      const { stdout } = await execFileAsync("du", ["-sk", path], {
        maxBuffer: 8 * 1024 * 1024,
      });
      const kb = Number.parseInt(stdout.split(/\s+/)[0] ?? "", 10);
      if (Number.isFinite(kb)) return kb * 1024;
    } catch {
      // fall through to the JS walker
    }
  }
  return jsDirSize(path);
}

async function jsDirSize(path: string): Promise<number> {
  let entries: Dirent[];
  try {
    entries = await readdir(path, { withFileTypes: true });
  } catch {
    return 0;
  }

  let total = 0;
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    const full = join(path, entry.name);
    try {
      if (entry.isDirectory()) {
        total += await jsDirSize(full);
      } else {
        const st = await lstat(full);
        total += st.size;
      }
    } catch {
      // ignore unreadable entries
    }
  }
  return total;
}

/** Run an async mapper over items with bounded concurrency. */
export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  mapper: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;

  async function worker(): Promise<void> {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await mapper(items[index] as T, index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () =>
    worker(),
  );
  await Promise.all(workers);
  return results;
}
