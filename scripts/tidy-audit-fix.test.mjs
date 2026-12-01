import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';

const script = join(import.meta.dirname, 'tidy-audit-fix.mjs');

function run(headYaml, currentYaml, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'tidy-'));
  const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore' });
  git('init', '-q');
  if (headYaml !== null) {
    writeFileSync(join(dir, 'pnpm-workspace.yaml'), headYaml);
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'head');
  }
  writeFileSync(join(dir, 'pnpm-workspace.yaml'), currentYaml);
  const r = spawnSync('node', [script, ...args], { cwd: dir, encoding: 'utf8' });
  return { status: r.status, yaml: readFileSync(join(dir, 'pnpm-workspace.yaml'), 'utf8') };
}

test('merges overlapping overrides so the highest fix wins', () => {
  const { yaml } = run(
    'overrides:\n  glob@>=9.0.0 <14.0.2: ^14.0.2\n',
    'overrides:\n  glob@>=9.0.0 <14.0.2: ^14.0.2\n  glob@>=13.0.5 <=14.0.5: ^14.0.6\n',
  );
  assert.equal(yaml, "overrides:\n  'glob@>=9.0.0 <14.0.6': '^14.0.6'\n");
});

test('keeps ranges that only overlap through the fix version apart', () => {
  const current = 'overrides:\n  x@<=1.9.9: ^3.0.0\n  x@>=2.0.0 <2.4.0: ^2.4.0\n';
  assert.equal(run(null, current).yaml, current);
});

test('merges entries after a blank line or comment in overrides', () => {
  const { yaml } = run(
    'overrides:\n  a@<1.0.0: ^1.0.0\n',
    'overrides:\n  a@<1.0.0: ^1.0.0\n\n# pnpm\n  a@>=0.5.0 <1.2.0: ^1.2.0\nother: 1\n',
  );
  assert.match(yaml, /'a@<1\.2\.0': '\^1\.2\.0'/);
  assert.doesNotMatch(yaml, /a@<1\.0\.0/);
});

test('restores a flow style release age exclude list', () => {
  const { yaml } = run(
    'minimumReleaseAgeExclude: [keep@1.0.0]\noverrides:\n  a@<1.0.0: ^1.0.0\n',
    'minimumReleaseAgeExclude: [ keep@1.0.0, cross-spawn@7.1.0 ]\noverrides:\n  a@<1.0.0: ^1.0.0\n',
  );
  assert.equal(yaml, 'minimumReleaseAgeExclude: [keep@1.0.0]\noverrides:\n  a@<1.0.0: ^1.0.0\n');
});

test('restores an unindented release age exclude list', () => {
  const { yaml } = run(
    'minimumReleaseAgeExclude:\n- keep@1.0.0\n',
    'minimumReleaseAgeExclude:\n  - keep@1.0.0\n  - evil@9.9.9\n',
  );
  assert.equal(yaml, 'minimumReleaseAgeExclude:\n- keep@1.0.0\n');
});

test('removes a release age exclude list pnpm added', () => {
  const { yaml } = run('packages: [a]\n', 'packages: [a]\n\nminimumReleaseAgeExclude:\n- evil@9.9.9\n');
  assert.equal(yaml, 'packages: [a]\n');
});

test('restores release age exclusions in CRLF files', () => {
  const { yaml } = run(
    'minimumReleaseAgeExclude:\r\n  - keep@1.0.0\r\n',
    'minimumReleaseAgeExclude:\n  - keep@1.0.0\n  - evil@9.9.9\n',
  );
  assert.equal(yaml, 'minimumReleaseAgeExclude:\n  - keep@1.0.0\n');
});

test('dropping an immature package restores its default branch override', () => {
  const { yaml } = run(
    'overrides:\n  glob@>=9.0.0 <14.0.2: ^14.0.2\n',
    "overrides:\n  'glob@>=9.0.0 <14.0.6': '^14.0.6'\n  ws@<8.0.0: ^8.0.0\n",
    ['glob'],
  );
  assert.equal(yaml, 'overrides:\n  ws@<8.0.0: ^8.0.0\n  glob@>=9.0.0 <14.0.2: ^14.0.2\n');
});

test('removes overrides pnpm added when every fix is dropped', () => {
  const { yaml } = run('packages: [a]\n', 'packages: [a]\n\noverrides:\n  ws@<8.0.0: ^8.0.0\n', ['ws']);
  assert.equal(yaml, 'packages: [a]\n');
});

test('fails on an overrides format it cannot edit', () => {
  assert.equal(run(null, 'overrides: { a@<1.0.0: ^1.0.0 }\n').status, 1);
});
