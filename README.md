# Lift Tracker

Create an exercise and log sets, reps and weight from your browser. A local Fastify server saves your history in SQLite. Each exercise has its own history, available after restarting the app.

## Organize a training split

Lift Tracker opens on **Current split**. Choose **New split** to start another one. Opening an empty split saves nothing. Enter a name and press Enter or leave the field, or add an exercise to save automatically. Blank names become the first available **Unnamed 1**, **Unnamed 2** and so on. Names are trimmed and unique regardless of case.

Use **Find exercise** to add an existing exercise or create one inline. Add the same exercise more than once if needed. Drag rows or open **⋮** for **Move up**, **Move down** and **Remove**. Select a row to see its history and log a lift.

Switch saved splits with the selector. **Duplicate** opens an independently ordered copy with the same exercises. **Delete split** lets you choose another split or start empty. Removing a row or deleting a split preserves every exercise and lift entry.

## Log a lift

1. Select a row in the current split, or open **Exercises** to add or choose an exercise without a split. Names must be unique after trimming and ignoring case.
2. Enter positive whole numbers for sets and reps. Weight may be zero and accepts up to three decimal places.
3. **Log** the lift using the button currently labeled **Submit lift**. The server uses today's local date. If this exercise already has an entry today, confirm to add another or cancel to keep the form unchanged.

Typing alone never saves history. Changing exercises or reloading discards unsaved form values. Entries cannot yet be edited or deleted.

## Run locally

Use Node.js 26.15.1 (see `.node-version`) and pnpm 11.25.0. Run commands from the repository root. Installation requires network access. The application can run offline afterward.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [Lift Tracker](http://127.0.0.1:5173). Vite proxies `/api` to Fastify. For separate terminals use `pnpm dev:api` and `pnpm dev:web`. The combined command also watches both shared packages.

- [System status](http://127.0.0.1:5173/status) checks [API health](http://127.0.0.1:3000/api/v1/health). Use **Check again** or **Retry** to refresh.
- [API documentation](http://127.0.0.1:3000/docs) is generated from Zod route schemas and available only during development.

For production, stop development servers, run `pnpm build`, then `pnpm start`. Open [the built app](http://127.0.0.1:3000). Fastify serves both the SPA and API on loopback. Keep the workspace, dependencies, build output and `apps/api/migrations` together. Use Ctrl+C to stop.

## Configuration and local data

No configuration is required. Set environment variables or copy `.env.example` to `.env` at the root. Restart servers after changes. Process variables take precedence.

| Variable        | Default         | Purpose                                                                                     |
| --------------- | --------------- | ------------------------------------------------------------------------------------------- |
| `PORT`          | `3000`          | Fastify port and Vite proxy target. Keep 5173 free for Vite.                                |
| `LOG_LEVEL`     | `info`          | Pino level from trace through fatal, or silent                                              |
| `DATABASE_PATH` | Depends on mode | Absolute path or file relative to the repository root                                       |
| `WEIGHT_UNIT`   | `kg`            | Input and display unit for the whole app. Set to `kg` or `lb`, restart and reload the page. |

Development uses `.data/development.sqlite`. Production uses `lift-tracker/lift-tracker.sqlite` under the current user's application data directory (Windows `%LOCALAPPDATA%`, macOS `~/Library/Application Support`, Linux `$XDG_DATA_HOME` or `~/.local/share`). A path override applies to **both** modes. Avoid pointing development at a real archive.

## Migrations and recovery

The [archive schema](apps/api/migrations/001_exercise_archive.sql) stores exercises with a UUID, display name and unique normalized name key. Each lift entry has a UUID, exercise reference, local performance date (`YYYY-MM-DD`), sets, reps and integer millionths of a kilogram. One pound equals 0.45359237 kg. Changing units only changes presentation, rounded to at most three decimal places. History is indexed by exercise, descending date and ascending entry ID.

The [split schema](apps/api/migrations/002_splits.sql) stores unique normalized split names, ordered days and a single optional current selection. Each split starts with one unnamed day. [Exercise placements](apps/api/migrations/003_exercise_placements.sql) have independent UUIDs and unique positions within a day. Deleting a split cascades to its days and placements. Lift entries reference exercises directly and survive these deletions.

The API enables foreign keys and applies consecutive [SQL files](apps/api/migrations/README.md) before listening. We use `@blackglory/better-sqlite3-migrations` because it executes SQL with the existing connection and tracks progress via SQLite's `user_version` without an ORM. A surrounding transaction rolls back the entire pending batch. Startup refuses newer schemas.

Before upgrading an existing file, the API creates a SQLite backup in `<database-path>.backups/`. A failed backup or migration stops startup. These local snapshots protect upgrades only.

1. Stop all instances. Preserve the database, its sidecars and backups together.
2. Correct the underlying error (permissions, disk space or incompatible application version). After a rollback, retry with the original file first.
3. If recovery is necessary, copy a completed pre-upgrade `.sqlite` snapshot to a new filename in a clean directory. Ignore `.partial` files. Set `DATABASE_PATH` to the copy and start a compatible build. Verify the recovered contents before switching over permanently.

## Development checks

- `pnpm check` runs the formatting check, lint, type checking, Vitest and build. GitHub Actions runs it on pull requests and pushes to main.
- Run `pnpm format`, `pnpm lint`, `pnpm typecheck` or `pnpm test` individually as needed.
- Run `pnpm exec playwright install chromium --only-shell` once, then `pnpm test:e2e`. Playwright builds the app and starts an isolated production server on port 4317. Tests override any configured database path.

The workspace exposes shared schemas through `@lift-tracker/contracts` and reserves `@lift-tracker/domain` for shared rules. See the [architecture decisions](docs/adr/) for context.
