import { existsSync } from "node:fs";
import { dirname, join } from "node:path";

export type Group = "cache" | "build-output" | "guarded";

/**
 * Regenerable dev artifacts, grouped by how safe they are to delete:
 *
 *  - `cache`        install/build caches that are always safe to remove; the
 *                   next install or build recreates them.
 *  - `build-output` compiled output (dist, build, out, coverage). Almost always
 *                   regenerable, but a few projects commit source or extracted
 *                   assets under these names, so they are flagged in yellow and
 *                   can be turned off with `--no-build-output`.
 *  - `guarded`      names that also occur as real source folders. Only deleted
 *                   when a marker file next to them proves what they are.
 */
export interface CacheCategory {
  name: string;
  group: "cache" | "build-output";
  note: string;
}

export interface GuardedCategory {
  name: string;
  group: "guarded";
  note: string;
  /** True only when the directory is provably a generated artifact. */
  qualifies(dir: string): boolean;
}

export const CACHE_CATEGORIES: CacheCategory[] = [
  { name: "node_modules", group: "cache", note: "npm/pnpm/yarn/bun packages" },
  { name: ".next", group: "cache", note: "Next.js build cache" },
  { name: ".turbo", group: "cache", note: "Turborepo cache" },
  { name: ".nuxt", group: "cache", note: "Nuxt build cache" },
  { name: ".svelte-kit", group: "cache", note: "SvelteKit build cache" },
  { name: ".output", group: "cache", note: "Nitro/Nuxt output" },
  { name: ".astro", group: "cache", note: "Astro build cache" },
  { name: ".docusaurus", group: "cache", note: "Docusaurus cache" },
  { name: ".angular", group: "cache", note: "Angular build cache" },
  { name: ".expo", group: "cache", note: "Expo cache" },
  { name: ".vite", group: "cache", note: "Vite cache" },
  { name: ".parcel-cache", group: "cache", note: "Parcel cache" },
  { name: ".wrangler", group: "cache", note: "Cloudflare Wrangler cache" },
  { name: ".cache", group: "cache", note: "generic tool cache" },
  { name: "__pycache__", group: "cache", note: "Python bytecode cache" },
  { name: ".pytest_cache", group: "cache", note: "pytest cache" },
  { name: ".mypy_cache", group: "cache", note: "mypy cache" },
  { name: ".ruff_cache", group: "cache", note: "Ruff cache" },
  { name: ".gradle", group: "cache", note: "Gradle cache" },
  { name: "DerivedData", group: "cache", note: "Xcode derived data" },
];

export const BUILD_OUTPUT_CATEGORIES: CacheCategory[] = [
  { name: "dist", group: "build-output", note: "build output" },
  { name: "build", group: "build-output", note: "build output" },
  { name: "out", group: "build-output", note: "build output" },
  { name: "coverage", group: "build-output", note: "coverage report" },
];

export const GUARDED_CATEGORIES: GuardedCategory[] = [
  {
    name: "venv",
    group: "guarded",
    note: "Python virtualenv (requires pyvenv.cfg)",
    qualifies: (dir) => existsSync(join(dir, "pyvenv.cfg")),
  },
  {
    name: ".venv",
    group: "guarded",
    note: "Python virtualenv (requires pyvenv.cfg)",
    qualifies: (dir) => existsSync(join(dir, "pyvenv.cfg")),
  },
  {
    name: "target",
    group: "guarded",
    note: "Rust/Cargo target (requires Cargo.toml)",
    qualifies: (dir) => existsSync(join(dirname(dir), "Cargo.toml")),
  },
  {
    name: "Pods",
    group: "guarded",
    note: "CocoaPods (requires Podfile)",
    qualifies: (dir) => existsSync(join(dirname(dir), "Podfile")),
  },
];

export type ActiveCategory =
  | { group: "cache" | "build-output" }
  | { group: "guarded"; qualifies(dir: string): boolean };

export interface CategoryOptions {
  /** Category names to exclude. */
  skip?: string[];
  /** If set, only these category names are considered. */
  only?: string[];
  /** Include the build-output group (dist/build/out/coverage). Default true. */
  buildOutput?: boolean;
}

export interface ActiveCategories {
  /** Returns the matching category for a directory name, or undefined. */
  match(name: string): ActiveCategory | undefined;
  /** Names that ended up active, grouped for display. */
  describe(): { cache: string[]; buildOutput: string[]; guarded: string[] };
}

export function buildActiveCategories(
  options: CategoryOptions = {},
): ActiveCategories {
  const { skip = [], only, buildOutput = true } = options;
  const skipSet = new Set(skip);
  const onlySet = only ? new Set(only) : undefined;

  const map = new Map<string, ActiveCategory>();
  const describe = {
    cache: [] as string[],
    buildOutput: [] as string[],
    guarded: [] as string[],
  };

  const wanted = (name: string): boolean => {
    if (skipSet.has(name)) return false;
    if (onlySet && !onlySet.has(name)) return false;
    return true;
  };

  for (const cat of CACHE_CATEGORIES) {
    if (!wanted(cat.name)) continue;
    map.set(cat.name, { group: "cache" });
    describe.cache.push(cat.name);
  }

  if (buildOutput) {
    for (const cat of BUILD_OUTPUT_CATEGORIES) {
      if (!wanted(cat.name)) continue;
      map.set(cat.name, { group: "build-output" });
      describe.buildOutput.push(cat.name);
    }
  }

  for (const cat of GUARDED_CATEGORIES) {
    if (!wanted(cat.name)) continue;
    map.set(cat.name, { group: "guarded", qualifies: cat.qualifies });
    describe.guarded.push(cat.name);
  }

  return {
    match: (name) => map.get(name),
    describe: () => describe,
  };
}

export function allCategories(): (CacheCategory | GuardedCategory)[] {
  return [
    ...CACHE_CATEGORIES,
    ...BUILD_OUTPUT_CATEGORIES,
    ...GUARDED_CATEGORIES,
  ];
}
