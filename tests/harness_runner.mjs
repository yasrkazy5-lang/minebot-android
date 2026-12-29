// مشغّل سيناريوهات اختبار حي: node tests/harness_runner.mjs <scenario.mjs>
// السيناريو: export default async function (h) {...}
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
const require = createRequire(import.meta.url);
const { io } = require('socket.io-client');
const URL = process.env.LIVE_URL || 'http://127.0.0.1:3000';
const HOST = process.env.LIVE_HOST || 'minebotfleet2026.aternos.me';
const PORT = parseInt(process.env.LIVE_PORT || '12493', 10);
const USER = process.env.LIVE_USER || 'Tester9';
const s = io(URL, { transports: ['websocket'] });
let fleet = [];
const logs = [];
let detail = null, snap = null;
s.on('fleet', (l) => { fleet = l; });
s.on('init', (d) => { fleet = d.fleet || []; });
s.on('log', (e) => { logs.push(e); });
s.on('detail', (d) => { if (d && d.id === id0) detail = d; });
s.on('snap', (d) => { if (d && d.id === id0) snap = d; });
s.on('qres', (d) => { qres.push(d); });
const qres = [];
let id0 = null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const waitFor = async (fn, ms = 15000, step = 250) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await sleep(step); } return false; };
const st = () => { const b = fleet.find((x) => x.id === id0); return b ? b.status : null; };

(async () => {
  const init = await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no init')), 8000); s.once('init', (d) => { clearTimeout(t); res(d); }); });
  fleet = init.fleet || [];
  let bot = fleet.find((x) => x.cfg.username === USER);
  if (!bot) {
    const selP = new Promise((res) => s.once('selected', res));
    s.emit('addBot', { label: 'HarnessBot', host: HOST, port: PORT, username: USER, version: '1.21.11' });
    id0 = await selP;
    await sleep(400);
  } else id0 = bot.id;
  s.emit('select', id0);
  if (st() !== 'connected') {
    s.emit('disconnectBot', id0);
    await sleep(600);
    s.emit('connectBot', id0);
    const okc = await waitFor(() => st() === 'connected', 70000);
    if (!okc) { console.log('HARNESS: failed to connect, logs=' + logs.slice(-8).map((e) => e.text).join(' | ')); }
  }
  await sleep(1500);
  const h = {
    s, get id() { return id0; }, sleep, waitFor, USER,
    fleet: () => fleet, bot: () => fleet.find((x) => x.id === id0), st,
    detail: () => detail, snap: () => snap,
    logs: (from = 0) => logs.slice(from), logCount: () => logs.length,
    errs: (from = 0) => logs.slice(from).filter((e) => e.type === 'err').map((e) => e.text),
    async qcmd(text) {
      const n = qres.length;
      s.emit('qcmd', { id: id0, text });
      await waitFor(() => qres.length > n, 3000);
      return qres[qres.length - 1] || null;
    },
    cmd(name, args) { const n = logs.length; s.emit('cmd', { id: id0, name, args: args || [] }); return n; },
    waitLog(pred, ms = 15000, from = 0) { return waitFor(() => logs.slice(from).some((e) => pred(e.text, e)), ms, 200); },
    async logText(from = 0, n = 25) { return logs.slice(from).slice(-n).map((e) => e.type + ': ' + e.text).join('\n'); },
  };
  const mod = await import(pathToFileURL(process.argv[2]).href);
  try { await mod.default(h); } catch (e) { console.error('SCENARIO ERROR', e); }
  s.close();
  process.exit(0);
})().catch((e) => { console.error('HARNESS ERROR', e); process.exit(2); });
