# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install          # install dependencies (node-cron, commander)
npm test             # run tests (Node built-in test runner)
npm link             # install binaries globally from this checkout

node bin/cronpipe.js --help
node bin/cronpipe-ctl.js --help
```

## Architecture

Two CLI binaries, four small source modules:

```
bin/cronpipe.js   CLI — parse args, delegate to scheduler or run once
bin/cronpipe-ctl.js      CLI — parse a config file, schedule all jobs in-process

src/runner.js         Pipeline: gate → run → post-gate → finalise
src/scheduler.js      Parse schedule expressions and drive setInterval/node-cron
src/script-runner.js  Cross-platform subprocess spawner
src/config-parser.js  Parse pipe-delimited config files
```

### Pipeline logic (`src/runner.js`)

Each job runs four optional/required steps in order:

1. **gate** (optional) — if exits non-zero, the whole run is skipped
2. **run** (required) — the main script
3. **post-gate** (optional) — if exits non-zero, finalise is skipped
4. **finalise** (optional) — cleanup / reporting step

### Schedule expressions (`src/scheduler.js`)

- Simple intervals: `500ms`, `30s`, `10m`, `2h`, `1d` — runs immediately then repeats
- Cron syntax: standard 5-field, validated via `node-cron`
- Without `--schedule`, `cronpipe` runs once and exits

### Cross-platform script execution (`src/script-runner.js`)

Script type is determined by file extension:

| Extension | Runner |
|-----------|--------|
| `.js` / `.mjs` / `.cjs` | `node` |
| `.ps1` | `powershell.exe` (Windows) / `pwsh` (Linux/Mac) |
| `.sh` | `bash` |
| none | `bash` (Linux/Mac) / `powershell.exe` (Windows) |

### Config file format (`cronpipe-ctl`)

Pipe-delimited, one job per line. Use `-` for optional fields.

```
# schedule | gate | run | post-gate | finalise

10m | - | ./script.js | - | -
1h  | ./gate.sh | ./script.js | - | ./finalise.ps1
0 0 * * * | - | ./script.ps1 | ./post-gate.ps1 | ./finalise.ps1

# Minimal form (no gate):
30m | ./script.js
```

`cronpipe-ctl` loads the config and schedules all jobs in the same process.
`cronpipe` handles a single job per process.
