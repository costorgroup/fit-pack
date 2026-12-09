// Small load test for public, cacheable endpoints (no accounts, no writes).
//   pnpm --filter @fitpack/api ops:load-test -- --base http://localhost:4000 --requests 250 --concurrency 10
// The API limits each IP to 300 requests/minute: run from several machines or raise the limit
// on staging for bigger tests. Reports throughput and latency percentiles per endpoint.
const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const base = arg('base', 'http://localhost:4000').replace(/\/$/, '');
const total = Number(arg('requests', 250));
const concurrency = Number(arg('concurrency', 10));
const city = arg('city', 'kragujevac');
const PATHS = [
  '/v1/health',
  `/v1/public/plans?city=${city}`,
  `/v1/public/menus?city=${city}`,
  '/v1/public/faq',
  '/v1/public/pages/how-it-works',
];

const results = new Map(PATHS.map((p) => [p, { ms: [], errors: 0, statuses: {} }]));
let next = 0;
const started = performance.now();
const worker = async () => {
  while (next < total) {
    const path = PATHS[next % PATHS.length];
    next += 1;
    const t0 = performance.now();
    try {
      const res = await fetch(base + path);
      await res.arrayBuffer();
      const r = results.get(path);
      r.statuses[res.status] = (r.statuses[res.status] ?? 0) + 1;
      if (res.status >= 400) r.errors += 1;
      r.ms.push(performance.now() - t0);
    } catch {
      results.get(path).errors += 1;
    }
  }
};
await Promise.all(Array.from({ length: concurrency }, worker));
const seconds = (performance.now() - started) / 1000;
const pct = (arr, p) => {
  if (!arr.length) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
console.log(
  `${total} requests, concurrency ${concurrency}, ${seconds.toFixed(1)} s, ${(total / seconds).toFixed(0)} req/s\n`,
);
console.log(
  'endpoint'.padEnd(36),
  'n'.padStart(5),
  'p50'.padStart(8),
  'p95'.padStart(8),
  'p99'.padStart(8),
  ' errors',
);
for (const [path, r] of results) {
  console.log(
    path.padEnd(36),
    String(r.ms.length).padStart(5),
    `${pct(r.ms, 50).toFixed(0)}ms`.padStart(8),
    `${pct(r.ms, 95).toFixed(0)}ms`.padStart(8),
    `${pct(r.ms, 99).toFixed(0)}ms`.padStart(8),
    ` ${r.errors}`,
    JSON.stringify(r.statuses),
  );
}
const all = [...results.values()].flatMap((r) => r.ms);
const errors = [...results.values()].reduce((n, r) => n + r.errors, 0);
console.log(`\noverall p95 ${pct(all, 95).toFixed(0)} ms, errors ${errors}`);
process.exitCode = errors > 0 || pct(all, 95) > 300 ? 1 : 0;
