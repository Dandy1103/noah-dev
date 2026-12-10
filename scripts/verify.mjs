import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const workspace = resolve(root, '..');
const remotes = JSON.parse(readFileSync(join(root, 'remotes.json'), 'utf8'));
const proxy = readFileSync(join(workspace, 'noah-shell/proxy.conf.mjs'), 'utf8');
const routes = readFileSync(join(workspace, 'noah-shell/src/app/app.routes.ts'), 'utf8');
const errors = [];

for (const [route, remote] of Object.entries(remotes)) {
  const projectPackage = join(workspace, remote.project, 'package.json');
  if (!existsSync(projectPackage)) errors.push(`${route}: 找不到 ${remote.project}/package.json`);

  const proxyPattern = new RegExp(`['"]\/remotes\/${route}['"]\\s*:\\s*remote\\(${remote.port}\\)`);
  if (!proxyPattern.test(proxy)) errors.push(`${route}: Shell proxy 沒有對到 port ${remote.port}`);

  if (!new RegExp(`remote\\('${route}'\\)`).test(routes)) {
    errors.push(`${route}: Shell route 沒有設定 remote entry`);
  }

  const packageJson = JSON.parse(readFileSync(projectPackage, 'utf8'));
  if (typeof packageJson.scripts?.start !== 'string' || !packageJson.scripts.start.trim()) {
    errors.push(`${route}: package.json 缺少 npm start 入口`);
  }
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}

console.log(`${Object.keys(remotes).length} 個 remote 的專案、proxy、route 與 start 設定一致。`);
