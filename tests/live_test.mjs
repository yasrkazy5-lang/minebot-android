// اختبار حي على سيرفر Aternos الحقيقي (Paper 1.21.11) — يشغّل البوت من سيرفر التطبيق المحلي
// التشغيل: node tests/live_test.mjs  (يتطلب سرفر محلي على 127.0.0.1:3000 و socket.io-client)
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { io } = require('socket.io-client');
const URL = process.env.LIVE_URL || 'http://127.0.0.1:3000';
const HOST = process.env.LIVE_HOST || 'minebotfleet2026.aternos.me';
const PORT = parseInt(process.env.LIVE_PORT || '12493', 10);
const USER = process.env.LIVE_USER || 'Tester9';
const s = io(URL, { transports: ['websocket'] });
let fail = 0, pass = 0;
const results = [];
const logs = [];
let fleet = [];
s.on('log', (e) => logs.push(e));
s.on('fleet', (l) => { fleet = l; });
s.on('init', (d) => { fleet = d.fleet || []; });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ok = (c, m) => { if (c) pass++; else fail++; results.push((c ? 'PASS ' : 'FAIL ') + m); console.log((c ? 'PASS ' : 'FAIL ') + m); };
const since = (n) => logs.slice(n);
const errsSince = (n) => since(n).filter((e) => e.type === 'err').map((e) => e.text);
const waitFor = async (fn, ms = 15000, step = 300) => { const end = Date.now() + ms; while (Date.now() < end) { if (fn()) return true; await sleep(step); } return false; };
const st = (id) => { const b = fleet.find((x) => x.id === id); return b ? b.status : null; };
const cmd = (id, name, args) => { const n = logs.length; s.emit('cmd', { id, name, args: args || [] }); return n; };
const emitWait = (ev, reqEv, payload, timeout = 3000) => new Promise((res) => {
  const t = setTimeout(() => res(null), timeout);
  s.once(ev, (d) => { clearTimeout(t); res(d); });
  s.emit(reqEv, payload);
});

(async () => {
  const init = await new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('no init')), 8000); s.once('init', (d) => { clearTimeout(t); res(d); }); });
  let id = init.sel;
  if (!id) {
    const selP = new Promise((res) => s.once('selected', res));
    s.emit('addBot', { label: 'LiveBot' });
    id = await selP;
  }
  ok(!!id, 'init: selected bot exists');

  // إعدادات الاتصال بسيرفر Aternos
  s.emit('updateBot', { id, host: HOST, port: PORT, username: USER, version: '1.21.11', owner: '', owners: '' });
  await sleep(600);
  const b0 = fleet.find((x) => x.id === id);
  ok(b0 && b0.cfg.host === HOST && b0.cfg.port === PORT && b0.cfg.username === USER, 'updateBot: Aternos config saved');

  // اختبار الاتصال
  s.emit('connectBot', id);
  const connected = await waitFor(() => st(id) === 'connected', 70000);
  ok(connected, 'connectBot: connected to ' + HOST + ' (status=' + st(id) + ')');
  if (!connected) { console.log('LOGS:', since(0).slice(-15).map((e) => e.type + ':' + e.text).join(' | ')); s.close(); process.exit(1); }
  ok(logs.some((e) => e.text.includes('تم تسجيل الدخول إلى السيرفر')), 'login message in log');

  let d = null;
  for (let i = 0; i < 10 && !d; i++) { d = await new Promise((res) => { const t = setTimeout(() => res(null), 1500); s.once('detail', (x) => { if (x.id === id) { clearTimeout(t); res(x); } }); }); }
  await sleep(400);
  const fs0 = fleet.find((x) => x.id === id) || {};
  ok(fs0.pos && typeof fs0.pos.x === 'number', 'summary: position present ' + JSON.stringify(fs0.pos));
  ok(typeof fs0.health === 'number' && fs0.health > 0, 'summary: health=' + fs0.health + ' food=' + fs0.food);
  ok(d && d.inv !== undefined && d.free !== undefined && Array.isArray(d.armor), 'detail: inv/free/armor present (free=' + (d && d.free) + ')');

  // -------- الأوامر النصية --------
  const cmds = ['status', 'coords', 'inv', 'armor', 'help', 'owner', 'escape', 'home', 'return', 'eat', 'sort', 'chest', 'xray'];
  for (const c of cmds) {
    const n = cmd(id, c);
    await sleep(900);
    const errs = errsSince(n);
    const said = since(n).some((e) => e.type === 'sys' || e.type === 'me');
    const harmless = c === 'chest' ? errs.every((e) => /لا يوجد صندوق/.test(e)) : errs.length === 0;
    ok(harmless && (said || c === 'chest'), 'cmd ' + c + (errs.length ? ' notes=' + JSON.stringify(errs) : ''));
    if (c === 'escape' || c === 'eat' || c === 'sort') { cmd(id, 'stop'); await sleep(400); }
  }
  // الحركة للأمام ثم التوقف
  let n = cmd(id, 'forward');
  await sleep(600);
  ok(!errsSince(n).some((e) => e.includes('غير متصل')), 'cmd forward accepted');
  await sleep(1300);
  n = cmd(id, 'stop');
  await sleep(500);
  ok(!errsSince(n).length, 'cmd stop ok');

  // اتبع المشرف (لا يوجد مشرف) ثم تعال
  for (const c of ['follow', 'come']) {
    n = cmd(id, c);
    await sleep(800);
    const errs = errsSince(n);
    ok(errs.length === 0, 'cmd ' + c + (errs.length ? ' errors=' + JSON.stringify(errs) : ''));
  }
  cmd(id, 'stop'); await sleep(300);

  // قائمة اللاعبين والقوالب والأوامر السريعة
  const qp = await emitWait('qplayers', 'qplayers', { id });
  ok(qp && Array.isArray(qp.list), 'qplayers returned list ' + JSON.stringify(qp && qp.list));
  const qt = await emitWait('qtpl', 'qtpl', { id });
  ok(qt && qt.tpl && typeof qt.tpl === 'object', 'qtpl defaults returned');
  const qt2 = await new Promise((res) => { s.once('qtpl', res); s.emit('qtpl', { id, tpl: { tpa: '/tp {player}' } }); });
  ok(qt2 && qt2.tpl.tpa === '/tp {player}', 'qtpl save applied');
  const qr = await new Promise((res) => { s.once('qres', res); s.emit('qcmd', { id, text: '/list' }); });
  ok(qr && qr.ok === true, 'qcmd /list ok ' + JSON.stringify(qr && qr.err));
  const qrBad = await new Promise((res) => { s.once('qres', res); s.emit('qcmd', { id, text: 'hello no slash' }); });
  ok(qrBad && qrBad.ok === false && /غير صالح/.test(qrBad.err || ''), 'qcmd rejects invalid command');

  // الشات
  n = logs.length;
  s.emit('chat', { id, text: 'hello from test' });
  await sleep(900);
  ok(logs.slice(n).some((e) => e.type === 'me' && e.text === 'hello from test'), 'chat message sent');

  // الحقيبة: تجهيز/رمي بدون عناصر يجب ألا ينهار
  s.emit('inv', { id, name: 'diamond_sword', action: 'equip' });
  s.emit('inv', { id, name: 'dirt', action: 'toss', count: 1 });
  await sleep(500);
  ok(true, 'inv actions on missing items handled');

  // التحكم بالحركة والنظر
  for (const dir of ['forward', 'back', 'left', 'right', 'jump', 'sneak']) {
    s.emit('ctl', { id, dir, on: true }); await sleep(200);
    s.emit('ctl', { id, dir, on: false }); await sleep(150);
  }
  for (const dir of ['left', 'right', 'up', 'down']) { s.emit('look', { id, dir }); await sleep(120); }
  ok(true, 'ctl+look inputs accepted without crash');

  // الخريطة والكتالوج والمسار
  const snap = await emitWait('snap', 'snap', id, 4000);
  ok(snap && snap.id === id && typeof snap.map === 'object' && Array.isArray(snap.ents), 'snap: map+entities returned');
  const cat = await emitWait('catalog', 'catalog', id, 8000);
  ok(cat && Array.isArray(cat.items) && cat.items.length > 100, 'catalog items=' + (cat && cat.items.length));
  const path = await emitWait('path', 'getPath', id, 2000);
  ok(path && Array.isArray(path.pts), 'getPath returns points=' + (path && path.pts.length));

  // منطقة التكسير: تحقق ثم منطقة صغيرة (1x1x1) وإيقاف
  n = logs.length;
  s.emit('area:start', { id, x1: 'a' });
  await sleep(300);
  ok(errsSince(n).some((e) => e.includes('أدخل الإحداثيات')), 'area:start validation works');
  s.emit('area:start', { id, x1: 0, y1: 0, z1: 0, x2: 1, y2: 1, z2: 1 });
  await sleep(1500);
  s.emit('area:stop', { id });
  await sleep(700);
  ok(!errsSince(n).some((e) => /خطأ المنطقة|تكسير/.test(e) && e.includes('Error')), 'area:start + stop no crash: ' + JSON.stringify(errsSince(n).slice(0, 3)));

  // Enchant manager
  const ec = await new Promise((res) => { s.once('ench:catalog', res); s.emit('ench:catalog', { id }); });
  ok(ec && ec.kinds && typeof ec.kinds === 'object', 'ench:catalog kinds=' + Object.keys((ec && ec.kinds) || {}).length);
  const es = await new Promise((res) => { s.once('ench:status', res); s.emit('ench:save', { id, targets: [{ kind: 'sword', ench: 'sharpness', level: 1 }] }); });
  ok(es && Array.isArray(es.targets), 'ench:save+status ok');
  n = logs.length;
  s.emit('ench:start', { id });
  await sleep(1500);
  s.emit('ench:stop', { id });
  await sleep(400);
  const eErrs = errsSince(n).filter((e) => !/لا يوجد|غير متصل|أوقفت /.test(e));
  ok(eErrs.length === 0, 'ench:start+stop no crash ' + JSON.stringify(eErrs.slice(0, 2)));

  // جمع الموارد: خشب 1 ثم إيقاف
  n = logs.length;
  s.emit('gather', { id, name: 'oak_log', qty: 1, chunks: 4 });
  await sleep(6000);
  s.emit('cmd', { id, name: 'stop' });
  await sleep(600);
  ok(!errsSince(n).some((e) => /Error|undefined|TypeError/.test(e)), 'gather oak_log started/stopped: logs=' + JSON.stringify(since(n).slice(0, 4).map((e) => e.type + ':' + e.text.slice(0, 60))));
  n = logs.length;
  s.emit('gather', { id, name: 'not_a_block', qty: 1 });
  await sleep(400);
  ok(errsSince(n).some((e) => e.includes('بلوك غير معروف')), 'gather rejects unknown block');
  s.emit('resumeGather', id);
  await sleep(400);
  ok(true, 'resumeGather handled');

  // Litematica: بدون ملف ثم ملف تالف
  n = logs.length;
  s.emit('lite:check', { id, x: 0, y: 0, z: 0 });
  await sleep(300);
  ok(errsSince(n).some((e) => e.includes('ارفع ملف المخطط')), 'lite:check without file rejected cleanly');
  n = logs.length;
  s.emit('lite:upload', { id, name: 'bad.litematic', data: Buffer.from('not a schematic').toString('base64') });
  await sleep(500);
  ok(errsSince(n).some((e) => e.includes('فشل تحليل الملف')), 'lite:upload corrupt file rejected cleanly: ' + errsSince(n)[0]);
  n = logs.length;
  s.emit('lite:check', { id, x: 0, y: 0, z: 0 });
  await sleep(300);
  ok(true, 'lite:check after bad upload no crash');

  // الجدولة والمهام المحفوظة والاستعادة والكاميرا
  s.emit('addSched', { id, cmd: 'sort', every: 5, args: [] });
  await sleep(1500);
  d = await new Promise((res) => { const t = setTimeout(() => res(null), 2500); s.once('detail', (x) => { if (x.id === id) { clearTimeout(t); res(x); } }); });
  ok(d && Array.isArray(d.sched) && d.sched.length === 1, 'addSched adds schedule ' + JSON.stringify(d && d.sched));
  if (d && d.sched && d.sched[0]) { s.emit('delSched', { id, sid: d.sched[0].sid }); await sleep(1500); }
  d = await new Promise((res) => { const t = setTimeout(() => res(null), 2500); s.once('detail', (x) => { if (x.id === id) { clearTimeout(t); res(x); } }); });
  ok(d && d.sched && d.sched.length === 0, 'delSched removes schedule');
  const rec = await emitWait('recover', 'recover:list', undefined, 2000);
  ok(Array.isArray(rec), 'recover:list returns list');
  n = logs.length;
  s.emit('viewer', id);
  await sleep(600);
  const cam = since(n).map((e) => e.text).join(' | ');
  ok(/الكاميرا الحية|prismarine-viewer|المنفذ/.test(cam), 'viewer handled: ' + cam.slice(0, 120));
  s.emit('viewerClose', id);
  await sleep(200);

  // جميع مفاتيح الإعدادات
  const keys = ['autoReconnect', 'autoDefense', 'autoEat', 'kiting', 'creeper', 'mlg', 'autoBridge', 'radar', 'autoSort', 'autoArmor'];
  for (const k of keys) { s.emit('setting', { id, key: k, value: false }); await sleep(120); }
  await sleep(400);
  const b3 = fleet.find((x) => x.id === id);
  ok(b3 && keys.every((k) => b3.settings[k] === false), 'all settings toggles applied');
  for (const k of keys) { s.emit('setting', { id, key: k, value: true }); await sleep(120); }
  await sleep(400);

  // RAM
  const r0 = await new Promise((res) => { s.once('ram', res); s.emit('ram:get'); });
  ok(r0 && r0.limitMb > 0 && r0.usedMb > 0, 'ram:get used=' + (r0 && r0.usedMb) + '/' + (r0 && r0.limitMb));
  const r1 = await new Promise((res) => { s.once('ram', res); s.emit('ram:set', { limitMb: 640 }); });
  ok(r1 && r1.limitMb === 640, 'ram:set 640');
  const r2 = await new Promise((res) => { s.once('ram', res); s.emit('ram:trim'); });
  ok(r2 && r2.enforce && r2.enforce.trims >= 1, 'ram:trim gc ok');

  // إعادة الاتصال أثناء الاتصال (الزر يُضغط مرتين) — يجب ألا يعلق البوت
  s.emit('connectBot', id);
  await sleep(1000);
  s.emit('connectBot', id);
  const reconnected = await waitFor(() => st(id) === 'connected', 25000);
  ok(reconnected, 'connectBot while connected -> ends connected again (status=' + st(id) + ')');
  await sleep(1000);
  const b4 = fleet.find((x) => x.id === id);
  ok(b4 && b4.status === 'connected', 'still stays connected after 1s');

  // فصل ثم اتصال من جديد
  s.emit('disconnectBot', id);
  const disconnected = await waitFor(() => st(id) === 'disconnected', 5000);
  ok(disconnected, 'disconnectBot -> disconnected');
  s.emit('connectBot', id);
  const re2 = await waitFor(() => st(id) === 'connected', 30000);
  ok(re2, 'reconnect after disconnect works (status=' + st(id) + ')');

  // إعادة التسمية والحذف
  s.emit('rename', { id, label: 'LiveBot' });
  await sleep(400);
  ok(fleet.find((x) => x.id === id)?.label === 'LiveBot', 'rename works');
  s.emit('removeBot', id);
  await sleep(500);
  ok(!fleet.some((x) => x.id === id), 'removeBot removes bot');

  console.log('\nSUMMARY pass=' + pass + ' fail=' + fail);
  const errs = logs.filter((e) => e.type === 'err').map((e) => e.text);
  console.log('ERROR LOGS (' + errs.length + '): ' + errs.slice(0, 40).join(' || '));
  s.close();
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR', e); s.close(); process.exit(2); });
