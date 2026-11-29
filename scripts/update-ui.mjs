import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [version] = process.argv.slice(2);
if (process.argv.length !== 3 || !/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  console.error('Usage: npm run update:ui -- <published version>');
  process.exit(1);
}

const workspace = fileURLToPath(new URL('../../', import.meta.url));
const remotes = JSON.parse(readFileSync(new URL('../remotes.json', import.meta.url), 'utf8'));
const projects = ['noah-shell', ...new Set(Object.values(remotes).map(remote => remote.project))];
const windows = process.platform === 'win32';
const npm = windows ? 'npm.cmd' : 'npm';
const dependency = '@dandy1103/ui';
const release = `${dependency}@${version}`;
const originalFiles = new Map();

for (const project of projects) {
  const directory = join(workspace, project);
  const manifest = join(directory, 'package.json');
  const lockfile = join(directory, 'package-lock.json');
  const packageJson = readFileSync(manifest);
  if (!JSON.parse(packageJson).dependencies?.[dependency]) {
    throw new Error(`${project} does not declare ${dependency}.`);
  }
  originalFiles.set(manifest, packageJson);
  originalFiles.set(lockfile, readFileSync(lockfile));
}

const packageInfo = JSON.parse(execFileSync(npm, ['pack', release, '--dry-run', '--json', '--ignore-scripts'], {
  cwd: join(workspace, 'noah-shell'),
  encoding: 'utf8',
  shell: windows,
}))[0];
if (!packageInfo.files.some(file => file.path === 'styles/theme.scss')) {
  throw new Error(`${release} does not include the shared theme.`);
}

try {
  for (const project of projects) {
    console.log(`Updating ${project} to ${release}`);
    execFileSync(npm, ['install', release, '--save-exact', '--package-lock-only', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd: join(workspace, project),
      stdio: 'inherit',
      shell: windows,
    });
  }
} catch (error) {
  for (const [file, contents] of originalFiles) writeFileSync(file, contents);
  throw error;
}
