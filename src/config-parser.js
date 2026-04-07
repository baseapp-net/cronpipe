'use strict';

const fs = require('fs');

/**
 * Parses an cronpipe-ctl config file.
 *
 * Format (pipe-delimited, one job per line):
 *
 *   # comment
 *   schedule | run
 *   schedule | gate | run | post-gate | finalise | log-file
 *
 * All fields except schedule and run are optional — use "-" or leave empty.
 *
 * Examples:
 *   10m | ./run.js                                                    (agent only)
 *   1h  | ./gate.sh | ./run.js                                        (gate + agent)
 *   1h  | - | ./run.js | - | ./finalise.ps1                           (- holds position)
 *   0 * * * * | ./gate.sh | ./run.js | ./post.js | ./done.js          (full pipeline)
 *   10m | - | ./run.js | - | - | ./logs/agent.log                     (with log file)
 *
 * @param {string} filePath - Path to the config file
 * @returns {Array<{schedule, gate, run, postGate, finalise}>}
 */
function parseConfig(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const jobs = [];

  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line || line.startsWith('#')) continue;

    const parts = line.split('|').map((p) => p.trim());
    const norm = (v) => (!v || v === '-' ? null : v);

    let schedule, gate, run, postGate, finalise, logFile;

    if (parts.length === 2) {
      // schedule | run  (no gate)
      [schedule, run] = parts;
    } else if (parts.length >= 3) {
      // schedule | gate | run | [post-gate] | [finalise] | [log-file]
      [schedule, gate, run, postGate, finalise, logFile] = parts;
    } else {
      console.warn(`[cronpipe-ctl] line ${i + 1}: skipping — needs at least "schedule | run"`);
      continue;
    }

    if (!norm(run)) {
      console.warn(`[cronpipe-ctl] line ${i + 1}: skipping — run script is required`);
      continue;
    }

    jobs.push({
      schedule: schedule.trim(),
      gate: norm(gate),
      run: norm(run),
      postGate: norm(postGate),
      finalise: norm(finalise),
      logFile: norm(logFile),
    });
  }

  return jobs;
}

module.exports = { parseConfig };
