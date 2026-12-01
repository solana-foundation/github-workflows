import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const fmt = (v) => v.join('.');
const VER = '(\\d+\\.\\d+\\.\\d+)';
const KEY = new RegExp(`^((?:@[^@/]+/)?[^@]+)@(?:>=${VER}\\s+)?<=?${VER}$`);
const VAL = new RegExp(`^(\\^|>=)${VER}$`);

const drop = new Set(process.argv.slice(2));
const nameOf = (key) => key.match(/^((?:@[^@/]+\/)?[^@]+)/)[1];
const skipImmature = (entries, headEntries) => [
  ...entries.filter(([key]) => !drop.has(nameOf(key))),
  ...headEntries.filter(([key]) => drop.has(nameOf(key))),
];

function merge(entries) {
  const out = [];
  const groups = new Map();
  for (const [key, value] of entries) {
    const k = key.match(KEY);
    const v = String(value).match(VAL);
    if (!k || !v) { out.push([key, value]); continue; }
    const name = k[1];
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ key, value, op: v[1], lo: parse(k[2] ?? '0.0.0'), fix: parse(v[2]) });
  }
  for (const [name, list] of groups) {
    list.sort((a, b) => cmp(a.lo, b.lo));
    const merged = [];
    for (const e of list) {
      const last = merged.at(-1);
      if (last && cmp(e.lo, last.fix) < 0) {
        if (cmp(e.fix, last.fix) > 0) last.fix = e.fix;
        last.count++;
      } else merged.push({ ...e, count: 1 });
    }
    for (const g of merged) {
      if (g.count === 1) { out.push([g.key, g.value]); continue; }
      const lo = cmp(g.lo, [0, 0, 0]) === 0 ? '' : `>=${fmt(g.lo)} `;
      out.push([`${name}@${lo}<${fmt(g.fix)}`, `${g.op}${fmt(g.fix)}`]);
    }
  }
  return out;
}

const block = (lines, key) => {
  const start = lines.indexOf(`${key}:`);
  if (start === -1) return [-1, -1];
  let end = start + 1;
  while (end < lines.length && /^\s+\S/.test(lines[end])) end++;
  return [start, end];
};

const RELEASE_AGE = 'minimumReleaseAgeExclude';
const yamlFile = 'pnpm-workspace.yaml';
if (existsSync(yamlFile)) {
  const lines = readFileSync(yamlFile, 'utf8').split('\n');
  let head = [];
  try {
    head = execFileSync('git', ['show', `HEAD:./${yamlFile}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n');
  } catch {}
  const [hs, he] = block(head, RELEASE_AGE);
  const [cs, ce] = block(lines, RELEASE_AGE);
  if (cs !== -1) {
    lines.splice(cs, ce - cs, ...(hs === -1 ? [] : head.slice(hs, he)));
    if (hs === -1 && lines[cs - 1] === '' && lines[cs] === '') lines.splice(cs, 1);
  }

  const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2');
  const keyOf = (l) => unquote(l.slice(0, l.search(/:\s/)));
  const [os, oe] = block(head, 'overrides');
  const original = new Map();
  const toEntries = (ls) => ls.map((l) => {
    const k = keyOf(l);
    original.set(k, l);
    return [k, unquote(l.slice(l.search(/:\s/) + 1))];
  });
  const headEntries = os === -1 ? [] : toEntries(head.slice(os + 1, oe));
  const [start, end] = block(lines, 'overrides');
  if (start !== -1) {
    const entries = skipImmature(toEntries(lines.slice(start + 1, end)), headEntries);
    const body = merge(entries).map(([k, v]) => original.get(k) ?? `  '${k}': '${v}'`);
    lines.splice(start + 1, end - start - 1, ...body);
  }
  writeFileSync(yamlFile, lines.join('\n'));
}

const pkgFile = 'package.json';
if (existsSync(pkgFile)) {
  const text = readFileSync(pkgFile, 'utf8');
  const pkg = JSON.parse(text);
  if (pkg.pnpm) {
    let head = {};
    try {
      head = JSON.parse(execFileSync('git', ['show', `HEAD:./${pkgFile}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })).pnpm ?? {};
    } catch {}
    if (head[RELEASE_AGE]) pkg.pnpm[RELEASE_AGE] = head[RELEASE_AGE];
    else delete pkg.pnpm[RELEASE_AGE];
    if (pkg.pnpm.overrides) pkg.pnpm.overrides = Object.fromEntries(merge(skipImmature(Object.entries(pkg.pnpm.overrides), Object.entries(head.overrides ?? {}))));
    const indent = text.match(/^\s+/m)?.[0] ?? '  ';
    writeFileSync(pkgFile, JSON.stringify(pkg, null, indent) + (text.endsWith('\n') ? '\n' : ''));
  }
}
