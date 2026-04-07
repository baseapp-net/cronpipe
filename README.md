# cronpipe

Run scripts on a schedule with optional gate and finalise pipeline control.

- **Simple intervals** — `10m`, `2h`, `1d` or full cron syntax
- **Gate scripts** — conditionally skip a run based on exit code
- **Finalise scripts** — run cleanup or reporting after the main script
- **Overlap-safe** — if a run is still in progress at the next tick, the tick is skipped
- **Logging** — timestamped, labelled output to console and/or log file
- **Cross-platform** — Windows and Linux/Mac
- **Multi-script support** — `.js`, `.ps1`, and `.sh` scripts

## Usage

### Single job — `cronpipe`

```bash
npx cronpipe --run <script> [options]
```

| Option | Description |
|--------|-------------|
| `--run <script>` | **(required)** Script to run |
| `--gate <script>` | Run only if this exits `0` |
| `--post-gate <script>` | Run finalise only if this exits `0` |
| `--finalise <script>` | Script to run after the agent |
| `--schedule <expr>` | Interval or cron expression (omit to run once) |
| `--name <label>` | Label shown in log output |
| `--log <file>` | Append all output to a log file |

```bash
# Run once
npx cronpipe --run ./script.js

# Run every 10 minutes
npx cronpipe --run ./script.js --schedule 10m

# Full pipeline, hourly, with logging
npx cronpipe \
  --name my-job \
  --gate ./gate.sh \
  --run ./script.js \
  --post-gate ./post-gate.js \
  --finalise ./finalise.ps1 \
  --schedule 1h \
  --log ./my-job.log

# Cron syntax — every day at midnight
npx cronpipe --run ./script.js --schedule "0 0 * * *"
```

### Multiple jobs — `cronpipe-ctl`

Define all jobs in a config file and run them together in a single process:

```bash
npx cronpipe-ctl <config-file>
```

## Schedule expressions

| Format | Example | Description |
|--------|---------|-------------|
| Milliseconds | `500ms` | Every 500 milliseconds |
| Seconds | `30s` | Every 30 seconds |
| Minutes | `10m` | Every 10 minutes |
| Hours | `2h` | Every 2 hours |
| Days | `1d` | Every day |
| Cron | `0 9 * * 1-5` | 9am on weekdays |

Simple intervals run immediately on startup, then repeat. Cron expressions follow standard 5-field syntax.

## Pipeline

Each job runs four steps in order. Optional steps are skipped when not provided.

```
gate? ──► run ──► post-gate? ──► finalise?
```

- **gate** — if provided and exits non-zero, the entire run is skipped
- **run** — always runs if gate passes (or no gate is provided)
- **post-gate** — if provided and exits non-zero, finalise is skipped
- **finalise** — runs after agent if post-gate passes (or no post-gate is provided)

### Overlap protection

If a run is still in progress when the next tick fires, the tick is silently skipped. The running job is never interrupted and no backlog builds up — execution simply resumes at the following tick.

```
[cronpipe] previous run still in progress — skipping tick
```

## Logging

All script output is timestamped and prefixed with `[name:step]` so output from different jobs and pipeline steps stays identifiable.

```
2026-04-08 09:00:01 [my-job:gate] checking conditions...
2026-04-08 09:00:01 [my-job:run] starting task
2026-04-08 09:00:03 [my-job:run] task complete
2026-04-08 09:00:03 [my-job:finalise] sending report
```

Use `--log <file>` to append the same output to a file alongside the console. The file is appended to, not overwritten, so logs accumulate across restarts.

## Script types

The runner detects the script type from the file extension:

| Extension | Runner |
|-----------|--------|
| `.js` `.mjs` `.cjs` | `node` |
| `.ps1` | `powershell.exe` (Windows) / `pwsh` (Linux/Mac) |
| `.sh` | `bash` |
| *(none)* | `powershell.exe` (Windows) / `bash` (Linux/Mac) |

Scripts communicate pass/fail via exit code — `0` means pass, anything else means fail.

**Node.js example (gate):**
```js
// gate.js — allow run only between 9am–5pm
const hour = new Date().getHours();
process.exit(hour >= 9 && hour < 17 ? 0 : 1);
```

**Bash example (gate):**
```bash
#!/bin/bash
# gate.sh — skip if a lock file exists
[ -f /tmp/task.lock ] && exit 1
exit 0
```

**PowerShell example (gate):**
```powershell
# gate.ps1 — skip on weekends
$day = (Get-Date).DayOfWeek
if ($day -eq 'Saturday' -or $day -eq 'Sunday') { exit 1 }
exit 0
```

## Config file format (`cronpipe-ctl`)

Pipe-delimited, one job per line. Use `-` for optional fields you need to skip over.

```
# schedule | gate | run | post-gate | finalise | log-file
```

```
# Just schedule and run script
10m | ./script.js

# Gate + run (no finalise)
1h | ./gate.sh | ./script.js

# Skip gate, run finalise (- holds the gate position)
1h | - | ./script.js | - | ./finalise.js

# Full pipeline with log file
0 9 * * 1-5 | ./gate.ps1 | ./script.ps1 | ./post-gate.ps1 | ./finalise.ps1 | ./logs/job.log

# Mix of script types
30m | ./gate.js | ./script.sh | - | ./finalise.ps1
```

- Trailing optional fields can be omitted entirely
- `-` is only needed to skip an earlier field when a later one is specified
- Lines starting with `#` are comments

See [`example.agentctl`](example.agentctl) for a complete annotated example.

## Long-running processes

`npx` is best suited for one-off runs. For persistent scheduled jobs, install globally and manage with a process manager:

```bash
npm install -g cronpipe
```

**Linux (pm2):**
```bash
pm2 start "cronpipe-ctl jobs.agentctl" --name cronpipe
pm2 save
pm2 startup
```

**Windows (pm2):**
```powershell
pm2 start "cronpipe-ctl jobs.agentctl" --name cronpipe
pm2 save
pm2 startup
```

**Linux (systemd):** create `/etc/systemd/system/cronpipe.service`:
```ini
[Unit]
Description=cronpipe

[Service]
ExecStart=/usr/bin/cronpipe-ctl /path/to/jobs.agentctl
Restart=always

[Install]
WantedBy=multi-user.target
```
```bash
systemctl enable --now cronpipe
```

## Requirements

- Node.js 18 or later
- `bash` for `.sh` scripts (pre-installed on Linux/Mac; use Git Bash or WSL on Windows)
- `pwsh` for `.ps1` scripts on Linux/Mac ([PowerShell Core](https://github.com/PowerShell/PowerShell))

## License

MIT
