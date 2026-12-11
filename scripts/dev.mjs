import { spawn } from 'node:child_process';
import { createConnection } from 'node:net';
import { createInterface } from 'node:readline';
import { realpathSync, symlinkSync } from 'node:fs';
import { closeSync, existsSync, openSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { watchRemoteRebuild } from './reload.mjs';

const devRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const workspaceRoot = resolve(devRoot, '..');
const config = JSON.parse(readFileSync(join(devRoot, 'remotes.json'), 'utf8'));
const args = process.argv.slice(2);
const route = args.find((arg) => !arg.startsWith('--')) ?? '';
const noOpen = args.includes('--no-open');
const packageMode = args.includes('--package');

if (!route || !config[route]) {
  console.error(`用法：npm start -- <remote> [--no-open]\n可用 remote：${Object.keys(config).join(', ')}`);
  process.exit(1);
}

const remote = config[route];
const remoteRoot = join(workspaceRoot, remote.project);
const shellRoot = join(workspaceRoot, 'noah-shell');
const shellLockPath = join(devRoot, '.shell-start.lock');
const children = new Set();
let stopping = false;
let shellLockFd = null;
let stopRemoteReload;
const npmCommand = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';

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
  const label = cwd === shellRoot ? 'Shell' : `Remote ${route}`;
  const isWindowsCommand = process.platform === 'win32' && (command === 'npm.cmd' || command === 'npx.cmd');
  const executable = isWindowsCommand ? (process.env.ComSpec ?? 'cmd.exe') : command;
  const args = isWindowsCommand ? ['/d', '/s', '/c', command, ...commandArgs] : commandArgs;
  const child = spawn(executable, args, { cwd, stdio: ['inherit', 'pipe', 'pipe'] });
  const recent = [];
  for (const [input, output] of [[child.stdout, process.stdout], [child.stderr, process.stderr]]) {
    createInterface({ input, crlfDelay: Infinity }).on('line', (line) => {
      output.write(`[${label}] ${line}\n`);
      if (!line.trim()) return;
      recent.push(line.slice(-2000));
      if (recent.length > 12) recent.shift();
    });
  }
  children.add(child);
  child.once('error', (error) => {
    if (stopping) return;
    console.error(`[${label}] 子程序錯誤：${error.message}（無退出碼）`);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    children.delete(child);
    if (stopping) return;
    console.error(`[${label}] 已退出，退出碼：${code ?? '無'}${signal ? `，訊號：${signal}` : ''}`);
    child.once('close', () => console.error(`[${label}] 退出前的輸出：\n${recent.join('\n') || '（沒有輸出）'}`));
    if (!signal && code) stop(code);
  });
  return child;
}

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  stopRemoteReload?.();
  releaseShellLock();
  for (const child of children) child.kill('SIGINT');
  setTimeout(() => process.exit(code), 200);
}

function releaseShellLock() {
  if (shellLockFd === null) return;
  closeSync(shellLockFd);
  shellLockFd = null;
  try { unlinkSync(shellLockPath); } catch { /* Another process already cleaned it up. */ }
}

async function fail(message) {
  console.error(message);
  if (!stopping) {
    stopping = true;
    stopRemoteReload?.();
    releaseShellLock();
    for (const child of children) child.kill('SIGINT');
  }
  await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  process.exit(1);
}

function clearStaleShellLock() {
  try {
    const owner = Number(readFileSync(shellLockPath, 'utf8').trim());
    if (owner > 0) {
      process.kill(owner, 0);
      return false;
    }
  } catch (error) {
    if (error?.code !== 'ESRCH' && error?.code !== 'ENOENT') return false;
  }
  try { unlinkSync(shellLockPath); } catch { /* Another process removed it. */ }
  return true;
}

async function waitForRemoteEntry() {
  return waitUntilReady(async () => {
    try {
      const response = await fetch(`http://localhost:${remote.port}/remoteEntry.json`, { signal: AbortSignal.timeout(1000) });
      if (!response.ok) return false;
      const manifest = await response.json();
      return Array.isArray(manifest.exposes) && manifest.exposes.length > 0;
    } catch {
      // The Angular builder is still starting.
    }
    return false;
  });
}

async function ensureShell() {
  if (await portOpen(4200)) return true;
  const deadline = Date.now() + 180000;
  while (!stopping && Date.now() < deadline) {
    if (await portOpen(4200)) return true;
    try {
      shellLockFd = openSync(shellLockPath, 'wx');
      writeFileSync(shellLockFd, `${process.pid}\n`);
      try {
        if (await portOpen(4200)) return true;
        launch(npmCommand, ['start'], shellRoot);
        return await waitForPort(4200);
      } finally {
        releaseShellLock();
      }
    } catch (error) {
      if (error?.code !== 'EEXIST') throw error;
      clearStaleShellLock();
      await new Promise((resolveWait) => setTimeout(resolveWait, 500));
    }
  }
  return false;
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

if (route === 'hrm' && !packageMode && !args.includes('--federated')) {
  const source = join(remoteRoot, 'src');
  const link = join(shellRoot, 'src', 'local-hrm');
  if (!existsSync(link)) symlinkSync(source, link, process.platform === 'win32' ? 'junction' : 'dir');
  if (realpathSync(link) !== realpathSync(source)) throw new Error(`本機 HRM 來源不符：${link}`);
  console.log('本機 Shell + HRM：http://localhost:4201/hrm');
  launch(process.execPath, ['node_modules/@angular/cli/bin/ng.js', 'run', 'noah-shell:serve-original:hrm'], shellRoot);
} else {
  await startFederated();
}

async function startFederated() {
const remoteAlreadyUp = await portOpen(remote.port);
console.log(`啟動 ${route}：Shell 4200，Remote ${remote.port}`);

if (!remoteAlreadyUp) launch(npxCommand, ['ng', 'serve', ...(packageMode ? [] : (remote.serveArgs ?? []))], remoteRoot);

try {
  await Promise.all([
    ensureShell().then(ready => {
      if (!ready) throw new Error('Shell 在 180 秒內沒有啟動完成。');
      console.log('Shell 已就緒（4200）');
    }),
    waitForRemoteEntry().then(ready => {
      if (!ready) throw new Error(`Remote ${route} 在 180 秒內沒有提供有效的 remoteEntry.json。`);
      console.log(`Remote ${route} 已就緒（${remote.port}）`);
    }),
  ]);
} catch (error) {
  if (!stopping) await fail(error.message);
  return;
}

const manifest = join(remoteRoot, 'dist', remote.project, 'browser', 'remoteEntry.json');
try {
  stopRemoteReload = await watchRemoteRebuild(route, manifest);
} catch (error) {
  console.warn(`無法監看 ${route} 的熱更新：${error.message}`);
}

console.log(`開 http://localhost:4200/${route}`);
if (!noOpen && process.platform === 'darwin') {
  spawn('open', [`http://localhost:4200/${route}`], { stdio: 'ignore', detached: true }).unref();
}
}
