import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const parse = (v) => v.split('.').map(Number);
const cmp = (a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
const fmt = (v) => v.join('.');
const VER = '(\\d+\\.\\d+\\.\\d+)';
const KEY = new RegExp(`^((?:@[^@/]+/)?[^@]+)@(?:>=${VER}\\s+)?(<=?)${VER}$`);
const VAL = new RegExp(`^(\\^|>=)${VER}$`);

function merge(entries) {
  const out = [];
  const groups = new Map();
  for (const [key, value] of entries) {
    const k = key.match(KEY);
    const v = String(value).match(VAL);
    if (!k || !v) { out.push([key, value]); continue; }
    const name = k[1];
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push({ key, lo: parse(k[2] ?? '0.0.0'), hi: parse(k[4]), hiIncl: k[3] === '<=', fix: parse(v[2]) });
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
      if (g.count === 1) { out.push([g.key, `^${fmt(g.fix)}`]); continue; }
      const lo = cmp(g.lo, [0, 0, 0]) === 0 ? '' : `>=${fmt(g.lo)} `;
      out.push([`${name}@${lo}<${fmt(g.fix)}`, `^${fmt(g.fix)}`]);
    }
  }
  return out;
}

const pkgFile = 'package.json';
const pkgText = existsSync(pkgFile) ? readFileSync(pkgFile, 'utf8') : undefined;
const pkg = pkgText && JSON.parse(pkgText);
const originalManager = pkg?.packageManager;
const manager = originalManager?.match(new RegExp(`^pnpm@${VER}(?:\\+.*)?$`));

function takeManagerFix(entries) {
  if (!manager) return entries;
  const current = parse(manager[1]);
  return entries.filter(([key, value]) => {
    const k = key.match(KEY);
    const v = String(value).match(VAL);
    if (!k || !v || k[1] !== 'pnpm') return true;
    const below = cmp(current, parse(k[4]));
    if (cmp(current, parse(k[2] ?? '0.0.0')) < 0 || below > 0 || (below === 0 && k[3] === '<')) return true;
    pkg.packageManager = `pnpm@${v[2]}`;
    return false;
  });
}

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
  const unquote = (s) => s.trim().replace(/^(['"])(.*)\1$/, '$2');
  const isEntry = (l) => /^\s+[^\s#]/.test(l);
  const keyOf = (l) => unquote(l.slice(0, l.search(/:\s/)));
  const original = new Map();
  const toEntries = (ls) => ls.filter(isEntry).map((l) => {
    const k = keyOf(l);
    const v = unquote(l.slice(l.search(/:\s/) + 1).replace(/\s+#.*$/, ''));
    original.set(k, { line: l, value: v });
    return [k, v];
  });
  const [start, end] = region(lines, 'overrides');
  if (start !== -1) {
    if (!/^['"]?overrides['"]?\s*:\s*(#.*)?$/.test(lines[start])) fail(`unsupported overrides format in ${yamlFile}`);
    const body = lines.slice(start + 1, end);
    const merged = takeManagerFix(merge(toEntries(body))).map(([k, v]) => original.get(k)?.value === v ? original.get(k).line : `  '${k}': '${v}'`);
    const next = [...body.filter((l) => !isEntry(l)), ...merged];
    if (next.length) lines.splice(start + 1, end - start - 1, ...next);
    else lines.splice(start, end - start);
  }

  const out = lines.join('\n');
  if (out !== text.replace(/\r/g, '')) writeFileSync(yamlFile, text.includes('\r\n') ? out.replace(/\n/g, '\r\n') : out);
}

if (pkg) {
  const before = JSON.stringify(pkg);
  if (pkg.pnpm?.overrides) pkg.pnpm.overrides = Object.fromEntries(takeManagerFix(merge(Object.entries(pkg.pnpm.overrides))));
  if (JSON.stringify(pkg) !== before || pkg.packageManager !== originalManager) {
    const indent = pkgText.match(/^\s+/m)?.[0] ?? '  ';
    writeFileSync(pkgFile, JSON.stringify(pkg, null, indent) + (pkgText.endsWith('\n') ? '\n' : ''));
  }
}
