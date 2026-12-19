// Temporary https address for the phone (a browser gives GPS only to https). Run: npm run tunnel, stop: Ctrl+C.
// While it runs, the sign-in page can be opened from the internet by anyone who has the link.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';

// cloudflared 2026.12.2, https://github.com/cloudflare/cloudflared/releases/tag/2026.12.2
const EXE = 'tools/cloudflared.exe';
const SHA256 = '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264';
const SITE = process.env.TUNNEL_SITE || 'http://127.0.0.1:3100';

function stop(text: string): never {
  console.error(text);
  process.exit(1);
}

// A new address starts to work some seconds after it is given: opened too early, the phone may remember that it does not exist.
async function announce(link: string) {
  let ready = false;
  for (let i = 0; i < 20 && !ready; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    ready = await fetch(link, { signal: AbortSignal.timeout(8000) }).then((r) => r.ok, () => false);
  }
  console.log(`\nОткройте на телефоне: ${link}`);
  if (!ready) console.log('С этого компьютера ссылка пока не открылась. Если не откроется и на телефоне, запустите команду ещё раз.');
  console.log('Не пересылайте ссылку посторонним. Выключить: Ctrl+C.\n');
}

async function main() {
  if (!fs.existsSync(EXE)) stop(`Нет файла ${EXE}.`);
  if (createHash('sha256').update(fs.readFileSync(EXE)).digest('hex') !== SHA256) stop(`Файл ${EXE} не тот, что был проверен. Ссылку не включаю.`);
  if (!(await fetch(SITE, { signal: AbortSignal.timeout(5000) }).catch(() => null))) stop(`Сайт ${SITE} не отвечает. Сначала запустите его.`);

  console.log('Включаю ссылку, это займёт до минуты...');
  const child = spawn(EXE, ['tunnel', '--no-autoupdate', '--url', SITE], { stdio: ['ignore', 'ignore', 'pipe'] });
  let shown = false;
  let tail = '';
  child.stderr.on('data', (chunk: Buffer) => {
    tail = (tail + chunk.toString()).slice(-4000);
    const link = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/.exec(tail)?.[0];
    if (!link || shown) return;
    shown = true;
    void announce(link);
  });
  child.on('exit', (code) => {
    if (!shown) console.error(`Ссылка не включилась. Ответ программы:\n${tail}`);
    console.log('Ссылка выключена.');
    process.exit(code ?? 0);
  });
}

main();
