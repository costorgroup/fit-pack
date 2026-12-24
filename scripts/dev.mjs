// `pnpm dev`: starts the local database when it is not running, then every app.
// `pnpm dev:stop` (--stop): stops dev servers of this repository left over from an earlier run.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORTS = { 3000: 'sajt', 3001: 'aplikacija', 3002: 'admin', 4000: 'API', 8081: 'Expo' };
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const run = (command, args) => {
  try {
    return execFileSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return ''; // lsof exits with 1 when nothing matches
  }
};

/** Dev servers of this repository: whatever listens on our ports, plus an API watcher without one. */
const findLeftovers = () => {
  const processes = run('ps', ['-axo', 'pid=,ppid=,command='])
    .split('\n')
    .map((line) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(line))
    .filter(Boolean)
    .map(([, pid, ppid, command]) => ({ pid: Number(pid), ppid: Number(ppid), command }));
  const cwd = (pid) =>
    /^n(.*)$/m.exec(run('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']))?.[1] ?? '';
  const ours = (pid) => `${cwd(pid)}${sep}`.startsWith(join(root, 'apps') + sep);
  const found = new Map();
  const foreign = [];
  for (const [port, name] of Object.entries(PORTS))
    for (const pid of run('lsof', ['-nP', '-t', `-iTCP:${port}`, '-sTCP:LISTEN']).split('\n')) {
      if (!pid) continue;
      if (ours(Number(pid))) found.set(Number(pid), `${name} (port ${port})`);
      else foreign.push(`${name}: port ${port} drži drugi program (PID ${pid})`);
    }
  for (const p of processes)
    if (/concurrently.*tsc.*dist\/main\.js|--watch dist\/main\.js/.test(p.command) && ours(p.pid))
      found.set(p.pid, 'API (praćenje izmena)');
  // Children go too, or a watcher would leave its server behind.
  const all = new Set(found.keys());
  for (let size = -1; size !== all.size; ) {
    size = all.size;
    for (const p of processes) if (all.has(p.ppid)) all.add(p.pid);
  }
  return { found, foreign, pids: [...all] };
};

const isOpen = (port) =>
  new Promise((done) => {
    const socket = connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => (socket.destroy(), done(true)));
    socket.once('error', () => done(false));
  });

const describe = (found) => [...found].map(([pid, name]) => `  - ${name}, PID ${pid}`).join('\n');
const { found, foreign, pids } = findLeftovers();

if (process.argv.includes('--stop')) {
  console.log(found.size ? `Gasim:\n${describe(found)}` : 'Nema zaostalih dev servera.');
  if (process.argv.includes('--dry-run')) process.exit(0);
  const signal = (name) =>
    pids.forEach((pid) => {
      try {
        process.kill(pid, name);
      } catch {
        // Already gone.
      }
    });
  signal('SIGTERM');
  if (pids.length) await wait(2500);
  signal('SIGKILL');
  process.exit(0);
}

if (found.size || foreign.length) {
  if (found.size)
    console.error(
      `Dev serveri ovog projekta već rade:\n${describe(found)}\nUgasite ih sa: pnpm dev:stop, pa ponovo pokrenite pnpm dev.`,
    );
  for (const line of foreign) console.error(line);
  process.exit(1);
}

const envFile = join(root, '.env');
if (!existsSync(envFile)) {
  console.error('Nema .env datoteke. Napravite je sa: cp .env.example .env');
  process.exit(1);
}
const url = /^DATABASE_URL=["']?([^"'\n]+)/m.exec(readFileSync(envFile, 'utf8'))?.[1];
const { hostname, port } = new URL(url ?? 'postgresql://localhost:5432');
const dbPort = Number(port || 5432);
let database = null;
if (['localhost', '127.0.0.1'].includes(hostname) && !(await isOpen(dbPort))) {
  console.log('Baza ne radi, pokrećem lokalni PostgreSQL…');
  database = spawn(process.execPath, [join(root, 'scripts', 'dev-postgres.mjs')], {
    cwd: root,
    // Its own group: Ctrl+C stops the apps first and the database after them.
    detached: true,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, DEV_POSTGRES_PORT: String(dbPort) },
  });
  for (let tries = 0; !(await isOpen(dbPort)); tries += 1) {
    if (database.exitCode !== null || tries > 120) {
      console.error('Lokalna baza se nije pokrenula. Probajte: pnpm db:up:native');
      process.exit(1);
    }
    await wait(250);
  }
}

const apps = spawn(join(root, 'node_modules', '.bin', 'turbo'), ['run', 'dev'], {
  cwd: root,
  stdio: 'inherit',
});
for (const name of ['SIGINT', 'SIGTERM', 'SIGHUP'])
  process.on(name, () => name !== 'SIGINT' && apps.kill(name));
apps.once('exit', (code) => {
  if (!database || database.exitCode !== null) process.exit(code ?? 0);
  database.once('exit', () => process.exit(code ?? 0));
  database.kill('SIGTERM');
});
