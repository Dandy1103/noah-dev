import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: 'string', default: 'HEAD' },
    'theme-only': { type: 'boolean' },
    'installed-theme': { type: 'boolean' },
  },
});
if (positionals.length > 1) throw new Error('Usage: check-frontend.mjs [project] [--base commit] [--theme-only] [--installed-theme]');

const project = resolve(positionals[0] ?? '.');
const packageJson = JSON.parse(readFileSync(join(project, 'package.json'), 'utf8'));
const isShell = packageJson.name === 'noah-shell';
const problems = [];
const git = (...args) => execFileSync('git', args, { cwd: project, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
const filesIn = (...args) => git('ls-files', '-z', ...args).split('\0').filter(Boolean);
const report = (file, line, message) => problems.push({ file, line, message });
const themeImport = /^\s*@(?:use|forward)\s+['"](?:@dandy1103\/ui\/styles|\.\.\/\.\.\/noah-ui\/projects\/ui\/styles)\/(?:theme|controls|reset)['"]/m;
const themeToken = /(?:^|[\s;{])--(?:color-|font-(?:family|size|weight)-|spacing-|radius-|shadow-)[\w-]+\s*:/;
const stylesheet = /\.(?:scss|css)$/;
const implementation = /\.(?:scss|css|html|ts)$/;
const sharedClasses = new Set([
  'empty', 'error', 'hint', 'status-tag', 'is-link', 'is-even', 'is-odd', 'is-expanded', 'is-empty', 'is-blank',
]);

for (const file of ['src/styles.scss', 'src/styles.ui-local.scss']) {
  const path = join(project, file);
  if (file.endsWith('.ui-local.scss') && !existsSync(path)) continue;
  if (!existsSync(path) || !themeImport.test(readFileSync(path, 'utf8'))) {
    report(file, 1, 'Import the shared noah-ui theme through styles/controls, styles/reset or styles/theme.');
  }
}

if (values['installed-theme']) {
  const installedStyles = join(project, 'node_modules/@dandy1103/ui/styles');
  const entries = ['reset', 'controls'];
  if (!existsSync(join(installedStyles, 'theme.scss')) ||
      entries.some(entry => !importsTheme(join(installedStyles, entry + '.scss')))) {
    report('package-lock.json', 1, 'Update @dandy1103/ui to a release that includes the shared theme.');
  }
}

const sourceFiles = new Set(filesIn('--cached', '--others', '--exclude-standard', '--', 'src'));
for (const file of sourceFiles) {
  if (!stylesheet.test(file) || !existsSync(join(project, file))) continue;
  const source = readFileSync(join(project, file), 'utf8');
  for (const [index, line] of source.split('\n').entries()) {
    if (!/^\s*\/\//.test(line) && themeToken.test(line)) {
      report(file, index + 1, 'Define shared design tokens in noah-ui/styles/theme.scss.');
    }
  }
}

if (!values['theme-only']) {
  const base = git('rev-parse', '--verify', '--end-of-options', (values.base || 'HEAD') + '^{commit}').trim();
  const changed = new Set([
    ...git('diff', '--name-only', '--diff-filter=ACMRT', '-z', base, '--', 'src').split('\0').filter(Boolean),
    ...filesIn('--others', '--exclude-standard', '--', 'src'),
  ]);
  for (const file of changed) {
    if (!implementation.test(file) || !existsSync(join(project, file))) continue;
    const old = git('ls-tree', '--name-only', base, '--', file).trim() ? git('show', base + ':' + file) : '';
    const existingClasses = new Set(classNames(old));
    const patch = old
      ? git('diff', '--no-color', '--no-ext-diff', '--unified=0', base, '--', file)
      : readFileSync(join(project, file), 'utf8').split('\n').map(line => '+' + line).join('\n');
    let lineNumber = old ? 0 : 1;
    for (const line of patch.split('\n')) {
      const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)/.exec(line);
      if (hunk) {
        lineNumber = Number(hunk[1]);
      } else if (line.startsWith('+') && !line.startsWith('+++ ')) {
        inspect(file, lineNumber++, line.slice(1), existingClasses);
      } else if (line.startsWith(' ')) {
        lineNumber++;
      }
    }
  }
}

for (const { file, line, message } of problems) {
  console.error(`${file}:${line}: ${message}`);
}
if (problems.length) process.exitCode = 1;
else console.log(`Frontend rules passed for ${basename(project)}.`);

function classNames(markup) {
  const attributes = [...markup.matchAll(/(?:^|\s)class\s*=\s*(['"])([^'"\r\n]*?)\1/g)]
    .flatMap(match => match[2].trim().split(/\s+/).filter(Boolean));
  const bindings = [...markup.matchAll(/\[class\.([\w-]+)\]/g)].map(match => match[1]);
  return [...new Set([...attributes, ...bindings])];
}

function inspect(file, index, line, existingClasses) {
  if (/^\s*(?:\/\/|\/\*|\*\s|<!--)/.test(line)) return;
  if (file.endsWith('.ts') && /^\s*(?:template|styles)\s*:\s*(?:['"`]|\[)/.test(line)) {
    report(file, index, 'Use templateUrl and styleUrl for Angular component resources.');
  }
  if (!isShell && /\.(?:html|ts)$/.test(file)) {
    if (/(?:^|\s)(?:style\s*=|\[style(?:[.\]])|\[(?:ngStyle)\])/.test(line)) {
      report(file, index, 'Use shared utilities and component inputs for AP styles.');
    }
    for (const name of classNames(line)) {
      if (!existingClasses.has(name) && !sharedClasses.has(name) && !/^(?:noah|u)-/.test(name)) {
        report(file, index, `Use a shared component or utility for AP class "${name}".`);
      }
    }
  }
  if (!isShell && stylesheet.test(file)) {
    if (/::ng-deep|!important/.test(line)) {
      report(file, index, 'Use noah-ui instead of an AP selector override.');
    } else if (!/^\s*@(?:use|forward|include|layer)\b/.test(line) &&
      (/^\s*[-\w]+\s*:\s*[^;{}]+[;!]?\s*$/.test(line) || line.includes('{'))) {
      report(file, index, 'Put new AP styling rules in noah-ui.');
    }
  }
}

function importsTheme(file) {
  return existsSync(file) && /^\s*@use\s+['"]\.\/theme['"]/m.test(readFileSync(file, 'utf8'));
}
