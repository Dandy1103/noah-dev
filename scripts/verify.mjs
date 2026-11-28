import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const workspace = resolve(root, '..');
const remotes = JSON.parse(readFileSync(join(root, 'remotes.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(workspace, 'noah-shell/src/assets/federation.manifest.json'), 'utf8'));
const proxy = readFileSync(join(workspace, 'noah-shell/proxy.conf.mjs'), 'utf8');
const errors = [];

for (const [route, remote] of Object.entries(remotes)) {
  const projectPackage = join(workspace, remote.project, 'package.json');
  if (!existsSync(projectPackage)) errors.push(`${route}: 找不到 ${remote.project}/package.json`);

  const proxyPattern = new RegExp(`['"]\/remotes\/${route}['"]\\s*:\\s*remote\\(${remote.port}\\)`);
  if (!proxyPattern.test(proxy)) errors.push(`${route}: Shell proxy 沒有對到 port ${remote.port}`);

  const manifestPath = `/remotes/${route}/remoteEntry.json`;
  const manifestEntry = manifest[`noah-${route}`];
  if (manifestEntry !== manifestPath) errors.push(`${route}: federation manifest 不符合 ${manifestPath}`);

  const packageJson = JSON.parse(readFileSync(projectPackage, 'utf8'));
  const expectedStart = `node ../noah-dev/scripts/dev.mjs ${route}`;
  if (packageJson.scripts?.start !== expectedStart) {
    errors.push(`${route}: start 應為「${expectedStart}」`);
  }
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join('\n'));
  process.exit(1);
}

console.log(`${Object.keys(remotes).length} 個 remote 的專案、port、manifest 與 start 設定一致。`);
