'use strict';

const { spawn } = require('child_process');
const path = require('path');
const os = require('os');

const isWindows = os.platform() === 'win32';

function resolveScriptCommand(scriptPath) {
  const ext = path.extname(scriptPath).toLowerCase();

  switch (ext) {
    case '.js':
    case '.mjs':
    case '.cjs':
      return { cmd: process.execPath, args: [scriptPath] };

    case '.ps1':
      return isWindows
        ? { cmd: 'powershell.exe', args: ['-NonInteractive', '-File', scriptPath] }
        : { cmd: 'pwsh', args: ['-NonInteractive', '-File', scriptPath] };

    case '.sh':
      return { cmd: 'bash', args: [scriptPath] };

    default:
      return isWindows
        ? { cmd: 'powershell.exe', args: ['-NonInteractive', '-File', scriptPath] }
        : { cmd: 'bash', args: [scriptPath] };
  }
}

function timestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

/**
 * Pipes a readable stream line-by-line, prefixing each line and optionally
 * writing to a log file stream alongside the given output stream.
 */
function forwardLines(source, output, prefix, logStream) {
  let buf = '';
  source.on('data', (chunk) => {
    buf += chunk.toString();
    const lines = buf.split('\n');
    buf = lines.pop(); // hold incomplete last line
    for (const line of lines) {
      const formatted = `${timestamp()} ${prefix} ${line}\n`;
      output.write(formatted);
      logStream?.write(formatted);
    }
  });
  source.on('end', () => {
    if (buf) {
      const formatted = `${timestamp()} ${prefix} ${buf}\n`;
      output.write(formatted);
      logStream?.write(formatted);
      buf = '';
    }
  });
}

/**
 * Runs a script and resolves with its exit code.
 *
 * @param {string} scriptPath
 * @param {object} [opts]
 * @param {string} [opts.label]      - Prefix label for all output lines
 * @param {import('fs').WriteStream} [opts.logStream] - Optional file log stream
 */
function runScript(scriptPath, { label = '', logStream = null } = {}) {
  const { cmd, args } = resolveScriptCommand(scriptPath);
  const prefix = label ? `[${label}]` : '';

  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ['inherit', 'pipe', 'pipe'] });

    forwardLines(proc.stdout, process.stdout, prefix, logStream);
    forwardLines(proc.stderr, process.stderr, prefix, logStream);

    proc.on('close', (code) => resolve(code ?? 0));
    proc.on('error', reject);
  });
}

module.exports = { runScript, resolveScriptCommand };
