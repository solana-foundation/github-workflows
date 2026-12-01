import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const fmt = (v) => v.join('.');
const VER = '(\\d+\\.\\d+\\.\\d+)';
const KEY = new RegExp(`^((?:@[^@/]+/)?[^@]+)@(?:>=${VER}\\s+)?(<=?)${VER}$`);
const VAL = new RegExp(`^(\\^|>=)${VER}$`);
const RELEASE_AGE = 'minimumReleaseAgeExclude';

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
    groups.get(name).push({ key, value, op: v[1], lo: parse(k[2] ?? '0.0.0'), hi: parse(k[4]), hiIncl: k[3] === '<=', fix: parse(v[2]) });
  }
  for (const [name, list] of groups) {
    list.sort((a, b) => cmp(a.lo, b.lo));
    const merged = [];
    for (const e of list) {
      const last = merged.at(-1);
      const c = last ? cmp(e.lo, last.hi) : 1;
      if (c < 0 || (c === 0 && last.hiIncl)) {
        if (cmp(e.fix, last.fix) > 0) last.fix = e.fix;
        const h = cmp(e.hi, last.hi);
        if (h > 0 || (h === 0 && e.hiIncl)) { last.hi = e.hi; last.hiIncl = e.hiIncl; }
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

const headOf = (file) => {
  try {
    return execFileSync('git', ['show', `HEAD:./${file}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
};

const region = (lines, key) => {
  const start = lines.findIndex((l) => new RegExp(`^['"]?${key}['"]?\\s*:`).test(l));
  if (start === -1) return [-1, -1];
  let end = start + 1;
  while (end < lines.length && !/^[^\s#-]/.test(lines[end])) end++;
  while (end > start + 1 && /^\s*(#.*)?$/.test(lines[end - 1])) end--;
  return [start, end];
};

const fail = (msg) => {
  console.error(`tidy-audit-fix: ${msg}`);
  process.exit(1);
};

const yamlFile = 'pnpm-workspace.yaml';
if (existsSync(yamlFile)) {
  const text = readFileSync(yamlFile, 'utf8');
  const lines = text.replace(/\r/g, '').split('\n');
  const headText = headOf(yamlFile);
  const head = headText === null ? [] : headText.replace(/\r/g, '').split('\n');

  const [hs, he] = region(head, RELEASE_AGE);
  const [cs, ce] = region(lines, RELEASE_AGE);
  const headAge = hs === -1 ? [] : head.slice(hs, he);
  if (cs !== -1) {
    lines.splice(cs, ce - cs, ...headAge);
    if (hs === -1 && lines[cs - 1] === '' && lines[cs] === '') lines.splice(cs, 1);
  } else if (hs !== -1) fail(`${RELEASE_AGE} disappeared from ${yamlFile}`);

  const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2');
  const isEntry = (l) => /^\s+[^\s#]/.test(l);
  const keyOf = (l) => unquote(l.slice(0, l.search(/:\s/)));
  const original = new Map();
  const toEntries = (ls) => ls.filter(isEntry).map((l) => {
    const k = keyOf(l);
    original.set(k, l);
    return [k, unquote(l.slice(l.search(/:\s/) + 1).replace(/\s+#.*$/, ''))];
  });
  const [os, oe] = region(head, 'overrides');
  const headEntries = os === -1 ? [] : toEntries(head.slice(os + 1, oe));
  const [start, end] = region(lines, 'overrides');
  if (start !== -1) {
    if (!/^['"]?overrides['"]?\s*:\s*(#.*)?$/.test(lines[start])) fail(`unsupported overrides format in ${yamlFile}`);
    const body = lines.slice(start + 1, end);
    const merged = merge(skipImmature(toEntries(body), headEntries)).map(([k, v]) => original.get(k) ?? `  '${k}': '${v}'`);
    if (merged.length === 0 && os === -1) {
      lines.splice(start, end - start);
      if (lines[start - 1] === '' && lines[start] === '') lines.splice(start, 1);
    } else lines.splice(start + 1, end - start - 1, ...body.filter((l) => !isEntry(l)), ...merged);
  }

  const out = lines.join('\n');
  if (out !== text.replace(/\r/g, '')) writeFileSync(yamlFile, text.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out);
}

const pkgFile = 'package.json';
if (existsSync(pkgFile)) {
  const text = readFileSync(pkgFile, 'utf8');
  const pkg = JSON.parse(text);
  if (pkg.pnpm) {
    const before = JSON.stringify(pkg.pnpm);
    const headText = headOf(pkgFile);
    const head = headText === null ? {} : JSON.parse(headText).pnpm ?? {};
    if (head[RELEASE_AGE]) pkg.pnpm[RELEASE_AGE] = head[RELEASE_AGE];
    else delete pkg.pnpm[RELEASE_AGE];
    if (pkg.pnpm.overrides) pkg.pnpm.overrides = Object.fromEntries(merge(skipImmature(Object.entries(pkg.pnpm.overrides), Object.entries(head.overrides ?? {}))));
    if (JSON.stringify(pkg.pnpm) !== before) {
      const indent = text.match(/^\s+/m)?.[0] ?? '  ';
      writeFileSync(pkgFile, JSON.stringify(pkg, null, indent) + (text.endsWith('\n') ? '\n' : ''));
    }
  }
}
