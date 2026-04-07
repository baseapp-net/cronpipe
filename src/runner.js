'use strict';

const { runScript } = require('./script-runner');

/**
 * Executes the agent pipeline:
 *
 *   gate? → run → post-gate? → finalise?
 *
 * @param {object} opts
 * @param {string|null} opts.gate       - Path to gate script (optional)
 * @param {string}      opts.run      - Path to agent script (required)
 * @param {string|null} opts.postGate   - Path to post-gate script (optional)
 * @param {string|null} opts.finalise   - Path to finalise script (optional)
 * @param {string}      [opts.name]     - Label prefix used in log output
 * @param {import('fs').WriteStream} [opts.logStream] - Optional file log stream
 */
async function runPipeline({ gate, run, postGate, finalise, name = '', logStream = null }) {
  const label = (step) => name ? `${name}:${step}` : step;
  const log = (msg) => {
    console.log(msg);
    logStream?.write(msg + '\n');
  };

  if (gate) {
    log(`[cronpipe] gate: ${gate}`);
    const code = await runScript(gate, { label: label('gate'), logStream });
    if (code !== 0) {
      log(`[cronpipe] gate exited ${code} — skipping run`);
      return;
    }
  }

  log(`[cronpipe] run: ${run}`);
  await runScript(run, { label: label('run'), logStream });

  if (postGate) {
    log(`[cronpipe] post-gate: ${postGate}`);
    const code = await runScript(postGate, { label: label('post-gate'), logStream });
    if (code !== 0) {
      log(`[cronpipe] post-gate exited ${code} — skipping finalise`);
      return;
    }
  }

  if (finalise) {
    log(`[cronpipe] finalise: ${finalise}`);
    await runScript(finalise, { label: label('finalise'), logStream });
  }
}

module.exports = { runPipeline };
