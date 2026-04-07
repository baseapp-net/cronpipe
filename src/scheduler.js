'use strict';

const cron = require('node-cron');

// Matches simple interval expressions: 500ms, 30s, 10m, 2h, 1d
const INTERVAL_RE = /^(\d+)(ms|s|m|h|d)$/;
const MULTIPLIERS = { ms: 1, s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 };

/**
 * Parses a simple interval string (e.g. "10m", "1h") into milliseconds.
 * Returns null if the string is not a simple interval.
 */
function parseInterval(expr) {
  const match = expr.match(INTERVAL_RE);
  if (!match) return null;
  return parseInt(match[1], 10) * MULTIPLIERS[match[2]];
}

/**
 * Schedules a function to run on a given expression.
 *
 * Expression can be:
 *   - Simple interval: "30s", "10m", "2h", "1d"  (runs immediately, then repeats)
 *   - Cron syntax:     "0 * * * *"               (standard 5-field cron)
 *
 * Returns an object with a `stop()` method to cancel the schedule.
 *
 * @param {string}   expr  - Schedule expression
 * @param {function} fn    - Async-safe callback (errors are caught and logged)
 * @returns {{ stop: function }}
 */
function schedule(expr, fn) {
  let running = false;

  const safeRun = () => {
    if (running) {
      console.log('[cronpipe] previous run still in progress — skipping tick');
      return;
    }
    running = true;
    Promise.resolve(fn())
      .catch((err) => console.error('[cronpipe] pipeline error:', err.message))
      .finally(() => { running = false; });
  };

  const ms = parseInterval(expr);
  if (ms !== null) {
    safeRun(); // run immediately on first tick
    const timer = setInterval(safeRun, ms);
    return { stop: () => clearInterval(timer) };
  }

  if (cron.validate(expr)) {
    const task = cron.schedule(expr, safeRun);
    return { stop: () => task.stop() };
  }

  throw new Error(
    `Invalid schedule expression: "${expr}".\n` +
    'Use a simple interval (30s, 10m, 2h, 1d) or standard cron syntax (e.g. "0 * * * *").'
  );
}

module.exports = { schedule, parseInterval };
