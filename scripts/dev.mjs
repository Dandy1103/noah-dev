import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const devRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspaceRoot = resolve(devRoot, '..');
const config = JSON.parse(readFileSync(join(devRoot, 'remotes.json'), 'utf8'));
const args = process.argv.slice(2);
const route = args.find((arg) => !arg.startsWith('--')) ?? '';
const noOpen = args.includes('--no-open');

if (!route || !config[route]) {
  console.error(`用法：npm start -- <remote> [--no-open]\n可用 remote：${Object.keys(config).join(', ')}`);
  process.exit(1);
}

const remote = config[route];
const remoteRoot = join(workspaceRoot, remote.project);
const shellRoot = join(workspaceRoot, 'noah-shell');
const children = new Set();
let stopping = false;

function portOpen(port) {
  const probe = (host) => new Promise((resolveProbe, rejectProbe) => {
    const socket = createConnection({ port, host });
    const finish = (open) => {
      socket.removeAllListeners();
      socket.destroy();
      open ? resolveProbe() : rejectProbe();
    };
    socket.setTimeout(500);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));
  });
  return Promise.any([probe('127.0.0.1'), probe('::1')]).then(() => true, () => false);
}

function launch(command, commandArgs, cwd) {
  const child = spawn(command, commandArgs, { cwd, stdio: 'inherit' });
  children.add(child);
  child.on('exit', (code, signal) => {
    children.delete(child);
    if (!stopping && !signal && code) stop(code);
  });
  return child;
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGINT');
  setTimeout(() => process.exit(code), 200);
}

async function waitForRemoteEntry() {
  return waitUntilReady(async () => {
    try {
      const response = await fetch(`http://localhost:${remote.port}/remoteEntry.json`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return true;
    } catch {
      // The Angular builder is still starting.
    }
    return false;
  });
}

async function waitForPort(port) {
  return waitUntilReady(() => portOpen(port));
}

async function waitUntilReady(probe) {
  const deadline = Date.now() + 180000;
  while (!stopping && Date.now() < deadline) {
    if (await probe()) return true;
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  return false;
}

process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());

if (!existsSync(join(remoteRoot, 'package.json'))) {
  console.error(`找不到 remote 專案：${remoteRoot}`);
  process.exit(1);
}
if (!existsSync(join(shellRoot, 'package.json'))) {
  console.error(`找不到 Shell 專案：${shellRoot}`);
  process.exit(1);
}

const shellAlreadyUp = await portOpen(4200);
const remoteAlreadyUp = await portOpen(remote.port);
console.log(`啟動 ${route}：Shell 4200，Remote ${remote.port}`);

if (!remoteAlreadyUp) launch('npx', ['ng', 'serve'], remoteRoot);
if (!shellAlreadyUp) launch('npm', ['start'], shellRoot);

if (!await waitForRemoteEntry()) {
  console.error(`Remote ${route} 在 180 秒內沒有提供 remoteEntry.json。`);
  stop(1);
}

if (!await waitForPort(4200)) {
  console.error('Shell 在 180 秒內沒有啟動完成。');
  stop(1);
}

console.log(`開 http://localhost:4200/${route}`);
if (!noOpen && process.platform === 'darwin') {
  spawn('open', [`http://localhost:4200/${route}`], { stdio: 'ignore', detached: true }).unref();
}
