#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { program } = require('commander');
const { runPipeline } = require('../src/runner');
const { schedule } = require('../src/scheduler');
const { version } = require('../package.json');

program
  .name('cronpipe')
  .description('Run a script with optional gate and finalise pipeline control')
  .version(version)
  .requiredOption('--run <script>',      'Script to run (.js, .sh, .ps1)')
  .option('--gate <script>',               'Gate script — script runs only if this exits 0')
  .option('--post-gate <script>',          'Post-gate script — finalise runs only if this exits 0')
  .option('--finalise <script>',           'Finalise script to run after the main script')
  .option('--schedule <expr>',             'Run on a schedule: simple interval (10m, 1h, 1d) or cron syntax')
  .option('--name <label>',                'Label shown in log output')
  .option('--log <file>',                  'Append all script output to a log file')
  .parse();

const opts = program.opts();

const logStream = opts.log
  ? fs.createWriteStream(opts.log, { flags: 'a' })
  : null;

const config = {
  gate:      opts.gate     ?? null,
  run:     opts.run,
  postGate:  opts.postGate ?? null,
  finalise:  opts.finalise ?? null,
  name:      opts.name     ?? '',
  logStream,
};

if (opts.schedule) {
  try {
    schedule(opts.schedule, () => runPipeline(config));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
} else {
  runPipeline(config).catch((err) => {
    console.error('[cronpipe] fatal:', err.message);
    process.exit(1);
  });
}
