#!/usr/bin/env node
'use strict';

const fs = require('fs');
const { program } = require('commander');
const { parseConfig } = require('../src/config-parser');
const { runPipeline } = require('../src/runner');
const { schedule } = require('../src/scheduler');
const { version } = require('../package.json');

program
  .name('cronpipe-ctl')
  .description('Run multiple cronpipe jobs defined in a config file')
  .version(version)
  .argument('<config>', 'Path to cronpipe-ctl config file')
  .parse();

const [configFile] = program.args;

let jobs;
try {
  jobs = parseConfig(configFile);
} catch (err) {
  console.error(`[cronpipe-ctl] Failed to read config: ${err.message}`);
  process.exit(1);
}

if (jobs.length === 0) {
  console.error('[cronpipe-ctl] No valid jobs found in config file');
  process.exit(1);
}

console.log(`[cronpipe-ctl] Loaded ${jobs.length} job(s) from ${configFile}`);

for (const job of jobs) {
  const label = job.name ?? job.run;
  const logStream = job.logFile
    ? fs.createWriteStream(job.logFile, { flags: 'a' })
    : null;

  try {
    schedule(job.schedule, () => runPipeline({ ...job, logStream }));
    const logNote = job.logFile ? ` → ${job.logFile}` : '';
    console.log(`[cronpipe-ctl] Scheduled "${label}" — ${job.schedule}${logNote}`);
  } catch (err) {
    console.error(`[cronpipe-ctl] Failed to schedule "${label}": ${err.message}`);
  }
}
