// سيناريو محلي: تجهيز المنصة والمواد عبر أوامر البوت (op) ثم رفع المخطط وفحصه وبناؤه على سيرفر Paper محلي
import fs from 'fs';
export default async function (h) {
  const FILE = process.env.LITE_FILE || '/tmp/lite/small-hut-1.litematic';
  const X = parseInt(process.env.X || '0', 10), Y = parseInt(process.env.Y || '100', 10), Z = parseInt(process.env.Z || '0', 10);
  const mats = (process.env.LITE_MATS || 'birch_trapdoor:28,dark_oak_log:28,mud_brick_wall:24,birch_slab:13,birch_stairs:12,stripped_dark_oak_log:9,birch_fence:8,birch_fence_gate:4,dark_oak_stairs:4,dark_oak_trapdoor:3,glass_pane:3,lantern:1,dark_oak_door:1,cobblestone:32').split(',');
  const buf = fs.readFileSync(FILE);
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  if (process.env.SKIP_PREP !== '1') {
    await h.qcmd('/gamemode creative Tester9');
    await h.sleep(400);
    await h.qcmd('/fill ' + (X - 6) + ' ' + Y + ' ' + (Z - 6) + ' ' + (X + 12) + ' ' + Y + ' ' + (Z + 12) + ' stone', 600);
    await h.qcmd('/fill ' + (X - 6) + ' ' + (Y + 1) + ' ' + (Z - 6) + ' ' + (X + 12) + ' ' + (Y + 12) + ' ' + (Z + 12) + ' air', 600);
    await h.qcmd('/tp Tester9 ' + (X + 3) + ' ' + (Y + 1) + ' ' + (Z - 5) + ' 0 0', 600);
    await h.qcmd('/gamemode survival Tester9', 400);
    await h.qcmd('/effect give Tester9 resistance 9999 10 true', 300);
    await h.qcmd('/clear Tester9', 400);
    for (const m of mats) { const [n, c] = m.split(':'); await h.qcmd('/give Tester9 ' + n + ' ' + c, 250); }
    for (const g of ['diamond_pickaxe', 'diamond_axe', 'iron_pickaxe']) await h.qcmd('/give Tester9 ' + g, 250);
    await h.qcmd('/time set day', 300);
    await h.qcmd('/weather clear', 300);
    await h.qcmd('/difficulty peaceful', 400);
    await h.qcmd('/kill @e[type=!player]', 400);
    await h.qcmd('/gamerule doMobSpawning false', 300);
  }
  let n = h.logCount();
  h.s.emit('lite:upload', { id: h.id, name: FILE.split('/').pop(), data: buf.toString('base64') });
  await h.waitLog((t) => /محلل|تحليل|فشل/.test(t), 15000, n);
  await h.sleep(500);
  console.log('UPLOAD:', (await h.logText(n, 2)).replace(/\n/g, ' | '));
  n = h.logCount();
  h.s.emit('lite:check', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  await h.sleep(2200);
  console.log('CHECK:', (await h.logText(n, 2)).replace(/\n/g, ' | '));
  n = h.logCount();
  h.s.emit('lite:build', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  console.log('BUILD START', X, Y, Z);
  const maxS = parseInt(process.env.BUILD_TIMEOUT || '240', 10);
  let ended = false;
  for (let i = 0; i < maxS / 3; i++) {
    await h.sleep(3000);
    const b = h.bot();
    const logs = h.logs(n);
    if (logs.some((e) => /انتهى البناء/.test(e.text)) || (lite && lite.building === false && i > 0)) { ended = true; break; }
    if (i % 5 === 4) console.log('t+' + ((i + 1) * 3) + 's pos=' + JSON.stringify(b.pos) + ' mode=' + b.mode + ' done=' + (lite && lite.done) + ' last=' + (await h.logText(n, 1)).slice(0, 90));
  }
  console.log('ENDED:', ended);
  const errs = h.errs(n);
  const summary = {};
  for (const e of errs) { const k = e.replace(/-?\d+/g, 'N').slice(0, 50); summary[k] = (summary[k] || 0) + 1; }
  console.log('ERR SUMMARY:', JSON.stringify(summary).slice(0, 800));
  console.log('FINAL:', JSON.stringify(lite && { done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.blocks, building: lite.building, paused: lite.paused, missing: lite.missing }));
  console.log('LAST LOGS:\n' + (await h.logText(n, 6)));
}
