// سيناريو: بناء مخطط Litematica حقيقي على مستوى صحيح + مراقبة كاملة
export default async function (h) {
  const mats = (process.env.LITE_MATS || 'birch_trapdoor:28,dark_oak_log:28,mud_brick_wall:24,birch_slab:13,birch_stairs:12,stripped_dark_oak_log:9,birch_fence:8,birch_fence_gate:4,dark_oak_stairs:4,dark_oak_trapdoor:3,glass_pane:3,lantern:1,dark_oak_door:1').split(',');
  const X = parseInt(process.env.X || '-35'), Y = parseInt(process.env.Y || '100'), Z = parseInt(process.env.Z || '-363');
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  h.s.emit('lite:stop', { id: h.id });
  await h.sleep(1500);
  h.s.emit('cmd', { id: h.id, name: 'stop' });
  await h.sleep(800);
  await h.qcmd('/gamemode survival Tester9');
  await h.sleep(400);
  for (const m of mats) {
    const [name, cnt] = m.split(':');
    await h.qcmd('/give Tester9 ' + name + ' ' + cnt);
    await h.sleep(220);
  }
  await h.sleep(800);
  // تأكيد أن لا بلوكات من المحاولة السابقة فوق المنصة في نطاق البناء
  let n = h.logCount();
  h.s.emit('lite:check', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  await h.sleep(2500);
  console.log('CHECK:\n' + (await h.logText(n, 4)));
  h.s.emit('lite:build', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  console.log('BUILD STARTED at', X, Y, Z);
  let ended = false;
  for (let i = 0; i < 40; i++) {
    await h.sleep(3000);
    const b = h.bot();
    const d = h.detail();
    const l = await h.logText(n, 2);
    console.log('t=' + ((i + 1) * 3) + 's pos=' + JSON.stringify(b.pos) + ' mode=' + b.mode + ' task=' + b.task + ' | ' + l.replace(/\n/g, ' || ').slice(0, 180));
    if (lite && lite.building === false && i > 0) { console.log('LITE ENDED:', JSON.stringify({ done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, cursor: lite.cursor })); ended = true; break; }
    const logs = h.logs(n);
    if (logs.some((e) => /انتهى البناء|انتهت المهمة|توقف البناء/.test(e.text))) { ended = true; console.log('END LOG FOUND'); break; }
  }
  if (!ended) console.log('NOT ENDED YET — LITE:', JSON.stringify(lite && { building: lite.building, paused: lite.paused, done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, cursor: lite.cursor, missing: lite.missing }));
  console.log('FINAL LOGS:\n' + (await h.logText(n, 18)));
  console.log('FINAL LITE:', JSON.stringify(lite && { done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, layers: lite.layers, building: lite.building, missing: lite.missing }));
}
