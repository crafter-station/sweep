# sweep

Recursively find and delete regenerable dev artifacts to reclaim disk space.

`sweep` walks a directory, finds the folders that install and build steps
regenerate anyway (`node_modules`, `.next`, `.venv`, `dist`, framework caches,
and more), shows you how much space each one uses largest first, and deletes
them once you confirm.

```
  sweep ~/code

     4.4 GB  /Users/you/code/app/node_modules
   926.3 MB  /Users/you/code/app/.next
    29.2 MB  /Users/you/code/lib/dist

  total: 5.3 GB across 3 folders
  delete all of the above? [y/N]
```

## Install

```bash
npm install -g @crafter-station/sweep
# or run without installing
npx @crafter-station/sweep ~/code
```

## Usage

```bash
sweep [path] [options]
```

`path` defaults to the current directory. Without `--yes`, sweep always shows
the full list and asks before deleting anything.

### Options

| Flag | Description |
|------|-------------|
| `-n, --dry-run` | List what would be deleted, delete nothing |
| `-y, --yes` | Delete without asking for confirmation |
| `-s, --skip <name>` | Skip a category (repeatable, comma-separated) |
| `--only <name>` | Only these categories (repeatable, comma-separated) |
| `--no-build-output` | Keep `dist` / `build` / `out` / `coverage` folders |
| `--min-size <mb>` | Only include folders at least this many MB |
| `--json` | Machine-readable output (default when piped) |
| `-q, --quiet` | Suppress progress output |
| `-v, --version` | Print version |
| `-h, --help` | Show help |

### Examples

```bash
sweep                      # preview + confirm in the current directory
sweep ~/code               # sweep a specific directory
sweep -n ~/code            # dry run, delete nothing
sweep -y ~/code/project    # delete without confirmation
sweep --no-build-output .  # keep dist/build/out, clean everything else
sweep --only node_modules  # only sweep node_modules
sweep --min-size 100 ~/code   # only folders >= 100 MB
sweep --json ~/code        # JSON output for scripts and agents
sweep categories           # list the categories sweep knows about
```

## What it deletes

Run `sweep categories` for the live list. There are three groups:

**Always deleted** — install and build caches that are always regenerable:
`node_modules`, `.next`, `.turbo`, `.nuxt`, `.svelte-kit`, `.output`, `.astro`,
`.docusaurus`, `.angular`, `.expo`, `.vite`, `.parcel-cache`, `.wrangler`,
`.cache`, `__pycache__`, `.pytest_cache`, `.mypy_cache`, `.ruff_cache`,
`.gradle`, `DerivedData`.

**Build output** — deleted by default, kept with `--no-build-output`:
`dist`, `build`, `out`, `coverage`. These are almost always regenerable, but a
few projects commit source or store extracted assets under these names, so they
are printed in yellow and easy to exclude.

**Guarded** — names that also occur as real source folders, deleted only when a
marker file next to them proves what they are:

| Folder | Deleted only when |
|--------|-------------------|
| `venv` / `.venv` | it contains `pyvenv.cfg` |
| `target` | there is a `Cargo.toml` next to it |
| `Pods` | there is a `Podfile` next to it |

## Safety

- `.git` directories are never touched, and matched folders are never descended
  into.
- Without `--yes`, sweep lists everything and waits for confirmation.
- In JSON or non-interactive mode, sweep refuses to delete unless `--yes` is
  passed, so it never hangs waiting for input.
- It refuses `--yes` when pointed at `/` or your home directory. Review the
  list first in those cases.

Deletion is still irreversible. Use `--dry-run` first when in doubt.

## JSON output

`--json` (also the default when stdout is not a terminal) prints a single
object. Preview:

```json
{
  "root": "/Users/you/code",
  "dryRun": false,
  "totalBytes": 5691904000,
  "count": 3,
  "items": [
    { "path": "/Users/you/code/app/node_modules", "name": "node_modules", "group": "cache", "bytes": 4724464025 }
  ]
}
```

After deletion:

```json
{ "root": "/Users/you/code", "dryRun": false, "freedBytes": 5691904000, "deleted": 3, "failed": 0, "failures": [] }
```

## Development

```bash
bun run dev -- -n ~/code    # run from source
bun run build               # bundle to dist/ with tsup
bun run typecheck           # tsc --noEmit
bun run lint                # biome check
```

## License

MIT
