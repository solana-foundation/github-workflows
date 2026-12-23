import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const script = join(import.meta.dirname, 'tidy-audit-fix.mjs');

function run(currentYaml, pkg) {
  const dir = mkdtempSync(join(tmpdir(), 'tidy-'));
  writeFileSync(join(dir, 'pnpm-workspace.yaml'), currentYaml);
  if (pkg) writeFileSync(join(dir, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
  const r = spawnSync('node', [script], { cwd: dir, encoding: 'utf8' });
  return {
    status: r.status,
    yaml: readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8'),
    pkg: pkg && JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')),
  };
}

test('merges overlapping overrides so the highest fix wins', () => {
  const { yaml } = run(
    'overrides:\n  glob@>=9.0.0 <14.0.2: ^14.0.2\n  glob@>=13.0.5 <=14.0.5: ^14.0.6\n',
  );
  assert.equal(yaml, "overrides:\n  'glob@>=9.0.0 <14.0.6': '^14.0.6'\n");
});

test('keeps ranges that only overlap through the fix version apart', () => {
  const current = 'overrides:\n  x@<=1.9.9: ^3.0.0\n  x@>=2.0.0 <2.4.0: ^2.4.0\n';
  assert.equal(run(current).yaml, current);
});

test('merges entries after a blank line or comment in overrides', () => {
  const { yaml } = run(
    'overrides:\n  a@<1.0.0: ^1.0.0\n\n# pnpm\n  a@>=0.5.0 <1.2.0: ^1.2.0\nother: 1\n',
  );
  assert.match(yaml, /'a@<1\.2\.0': '\^1\.2\.0'/);
  assert.doesNotMatch(yaml, /a@<1\.0\.0/);
});

test('fails on an overrides format it cannot edit', () => {
  assert.equal(run('overrides: { a@<1.0.0: ^1.0.0 }\n').status, 1);
});

test('rewrites CRLF files with CRLF line endings', () => {
  const { yaml } = run('overrides:\r\n  a@<1.0.0: ^1.0.0\r\n  a@>=0.5.0 <1.2.0: ^1.2.0\r\n');
  assert.equal(yaml, "overrides:\r\n  'a@<1.2.0': '^1.2.0'\r\n");
});

test('caps merged overrides at the fix major even when pnpm wrote >=', () => {
  const { yaml } = run('overrides:\n  a@<1.0.0: ^1.0.0\n  a@>=0.5.0 <1.2.0: ">=1.2.0"\n');
  assert.equal(yaml, "overrides:\n  'a@<1.2.0': '^1.2.0'\n");
});

test('caps a single >= override so a future major is never forced in', () => {
  const { yaml } = run("overrides:\n  semver@>=7.0.0 <7.8.6: '>=7.8.6'\n");
  assert.equal(yaml, "overrides:\n  'semver@>=7.0.0 <7.8.6': '^7.8.6'\n");
});

test('leaves overrides that are not advisory ranges untouched', () => {
  const current = "overrides:\n  foo: '>=2.0.0'\n  bar@1: 1.2.3\n";
  assert.equal(run(current).yaml, current);
});

test('fixes a vulnerable pnpm in packageManager, which overrides cannot reach', () => {
  const { yaml, pkg } = run(
    'overrides:\n  a@<1.0.0: ^1.0.0\n  pnpm@>=12.0.0 <12.10.0: ^12.10.0\n',
    { packageManager: 'pnpm@12.3.4+sha512.abc' },
  );
  assert.equal(pkg.packageManager, 'pnpm@12.10.0');
  assert.equal(yaml, 'overrides:\n  a@<1.0.0: ^1.0.0\n');
});

test('removes the overrides key when the pnpm fix was its only entry', () => {
  const { yaml } = run('overrides:\n  pnpm@<12.10.0: ^12.10.0\nother: 1\n', { packageManager: 'pnpm@12.3.4' });
  assert.equal(yaml, 'other: 1\n');
});

test('keeps a pnpm override when packageManager is outside the vulnerable range', () => {
  const current = 'overrides:\n  pnpm@>=12.0.0 <12.10.0: ^12.10.0\n';
  for (const packageManager of ['pnpm@12.10.0', 'pnpm@11.28.2', 'npm@11.0.0']) {
    const { yaml, pkg } = run(current, { packageManager });
    assert.equal(yaml, current);
    assert.equal(pkg.packageManager, packageManager);
  }
});

test('fixes packageManager from overrides kept in package.json', () => {
  const { pkg } = run('packages: []\n', {
    packageManager: 'pnpm@12.3.4',
    pnpm: { overrides: { 'pnpm@>=12.0.0 <12.10.0': '>=12.10.0' } },
  });
  assert.deepEqual(pkg, { packageManager: 'pnpm@12.10.0', pnpm: { overrides: {} } });
});
