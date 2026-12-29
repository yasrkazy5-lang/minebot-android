// سيناريو: تنظيف المنطقة + رفع من جديد + بناء مخطط Litematica على أرضية صلبة
import fs from 'fs';
export default async function (h) {
  const FILE = process.env.LITE_FILE || '/tmp/lite/small-hut-1.litematic';
  const mats = (process.env.LITE_MATS || 'birch_trapdoor:28,dark_oak_log:28,mud_brick_wall:24,birch_slab:13,birch_stairs:12,stripped_dark_oak_log:9,birch_fence:8,birch_fence_gate:4,dark_oak_stairs:4,dark_oak_trapdoor:3,glass_pane:3,lantern:1,dark_oak_door:1').split(',');
  const X = parseInt(process.env.X || '-35'), Y = parseInt(process.env.Y || '100'), Z = parseInt(process.env.Z || '-363');
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  h.s.emit('lite:stop', { id: h.id });
  await h.sleep(1200);
  h.s.emit('cmd', { id: h.id, name: 'stop' });
  await h.sleep(1500);
  // تنظيف فوق المنصة وإعادة البوت لمكانه
  await h.qcmd('/fill -40 101 -368 -16 109 -344 air', 900);
  await h.qcmd('/tp Tester9 -28 101 -356 0 0', 2000);
  await h.qcmd('/gamemode survival Tester9', 600);
  await h.qcmd('/clear Tester9', 600);
  for (const m of mats) {
    const [name, cnt] = m.split(':');
    await h.qcmd('/give Tester9 ' + name + ' ' + cnt);
    await h.sleep(200);
  }
  await h.sleep(800);
  const buf = fs.readFileSync(FILE);
  let n = h.logCount();
  h.s.emit('lite:upload', { id: h.id, name: FILE.split('/').pop(), data: buf.toString('base64') });
  await h.waitLog((t) => /محلل|تحليل|فشل/.test(t), 15000, n);
  await h.sleep(700);
  console.log('UPLOAD:', (await h.logText(n, 2)));
  n = h.logCount();
  h.s.emit('lite:check', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  await h.sleep(2500);
  console.log('CHECK:', (await h.logText(n, 3)));
  n = h.logCount();
  h.s.emit('lite:build', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  console.log('BUILD STARTED', X, Y, Z);
  let ended = false;
  for (let i = 0; i < 45; i++) {
    await h.sleep(3000);
    const b = h.bot();
    const l = await h.logText(n, 1);
    console.log('t=' + ((i + 1) * 3) + 's pos=' + JSON.stringify(b.pos) + ' mode=' + b.mode + ' | ' + l.replace(/\n/g, ' ').slice(0, 130));
    if (lite && lite.building === false && i > 0) { ended = true; console.log('LITE ENDED'); break; }
    const logs = h.logs(n);
    if (logs.some((e) => /انتهى البناء/.test(e.text))) { ended = true; break; }
  }
  // ملخص أنواع السجلات
  const errs = h.errs(n);
  const summary = {};
  for (const e of errs) { const k = e.replace(/-?\d+/g, 'N').slice(0, 45); summary[k] = (summary[k] || 0) + 1; }
  console.log('ERR SUMMARY:', JSON.stringify(summary).slice(0, 600));
  console.log('FINAL LITE:', JSON.stringify(lite && { done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, layers: lite.layers, building: lite.building, paused: lite.paused, cursor: lite.cursor, missing: lite.missing }));
  console.log('LAST LOGS:\n' + (await h.logText(n, 8)));
}
