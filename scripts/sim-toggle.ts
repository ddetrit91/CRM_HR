// One command to switch the movement simulation on and off.
//   npm run sim               turn on if off, off if on
//   npm run sim -- on --demo  turn on and first mark the fictional staff as arrived
//   npm run sim -- off | status
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const PID_FILE = 'data/sim.pid';
const LOG_FILE = 'data/sim.log';

function runningPid(): number | null {
  if (!fs.existsSync(PID_FILE)) return null;
  const pid = Number(fs.readFileSync(PID_FILE, 'utf8'));
  try {
    process.kill(pid, 0);
    return pid;
  } catch {
    fs.rmSync(PID_FILE, { force: true });
    return null;
  }
}

function stop(pid: number) {
  try { process.kill(pid); } catch { /* already gone */ }
  fs.rmSync(PID_FILE, { force: true });
  console.log('Имитация выключена.');
}

async function start(extra: string[]) {
  fs.mkdirSync('data', { recursive: true });
  const out = fs.openSync(LOG_FILE, 'a');
  const child = spawn(process.execPath, ['--import', 'tsx', 'scripts/sim.ts', ...extra], {
    detached: true,
    stdio: ['ignore', out, out],
    windowsHide: true,
  });
  child.unref();
  fs.writeFileSync(PID_FILE, String(child.pid));
  await new Promise((r) => setTimeout(r, 2500));
  if (!runningPid()) {
    console.error(`Не запустилась. Смотрите ${LOG_FILE}`);
    process.exit(1);
  }
  console.log(`Имитация включена (каждые 3 секунды). Журнал: ${LOG_FILE}. Выключить: npm run sim`);
}

const [command, ...rest] = process.argv.slice(2);
const pid = runningPid();
if (command === 'status') console.log(pid ? `Имитация работает (процесс ${pid}).` : 'Имитация выключена.');
else if (command === 'off' || (!command && pid)) pid ? stop(pid) : console.log('Имитация и так выключена.');
else if (pid) console.log(`Имитация уже работает (процесс ${pid}). Выключить: npm run sim -- off`);
else start(command === 'on' ? rest : [command, ...rest].filter(Boolean));
