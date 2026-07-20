# sweep

Find and delete regenerable dev artifacts to reclaim disk space.

`sweep` walks a directory, finds the folders your install and build steps
regenerate anyway (`node_modules`, `.next`, `.venv`, `dist`, caches), and opens
an interactive tree so you can pick what to delete — with a live running total.

![sweep interactive tree](assets/sweep.png)

## Quick start

```bash
npx @crafter/sweep ~/code      # run once, nothing installed
npm install -g @crafter/sweep  # or install the `sweep` command
```

Also available via `pnpm dlx`, `bunx`, `yarn dlx` (run) and `pnpm/bun/yarn add -g` (install).

## Usage

```bash
sweep [path]        # interactive tree (path defaults to .)
sweep -n ~/code     # dry run — delete nothing
sweep -y ~/code     # delete everything found, no prompts
```

Everything regenerable starts selected; build output (`dist`/`build`/`out`)
starts off. Toggle a project to select all its artifacts, or drill in and pick
folders. Press **enter** to delete what's checked.

### Options

| Flag | Description |
|------|-------------|
| `-n, --dry-run` | List what would be deleted, delete nothing |
| `-y, --yes` | Delete everything found without prompting |
| `-s, --skip <name>` | Skip a category (comma-separated) |
| `--only <name>` | Only these categories (comma-separated) |
| `--no-build-output` | Keep `dist` / `build` / `out` / `coverage` |
| `--no-interactive` | Flat list + single confirmation |
| `--min-size <mb>` | Only folders at least this big |
| `--json` | Machine-readable output (default when piped) |
| `-q, --quiet` | Suppress progress output |

### Keys

`↑`/`↓` move · `space` toggle · `→`/`←` expand/collapse · `a` toggle all ·
`enter` delete · `q` cancel.

## What it deletes

Run `sweep categories` for the live list. Three groups:

- **Always** — install and build caches: `node_modules`, `.next`, `.turbo`,
  `.nuxt`, `.svelte-kit`, `.astro`, `.expo`, `.vite`, `.cache`, `__pycache__`,
  `.gradle`, `DerivedData`, and more.
- **Build output** — `dist`, `build`, `out`, `coverage`. Deleted by default,
  kept with `--no-build-output`.
- **Guarded** — names that can be real source, deleted only with proof next to
  them: `venv`/`.venv` (has `pyvenv.cfg`), `target` (has `Cargo.toml`), `Pods`
  (has `Podfile`).

## Safety

- `.git` is never touched.
- Without `--yes`, sweep lists everything and waits for confirmation.
- In JSON / non-interactive mode it won't delete unless `--yes` is passed.
- It refuses `--yes` at `/` or your home directory.

Deletion is irreversible — use `--dry-run` when in doubt.

## Development

```bash
bun run dev -- -n ~/code   # run from source
bun run build              # bundle to dist/
bun run typecheck          # tsc --noEmit
bun run lint               # biome check
```

## License

MIT
