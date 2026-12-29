// سيناريو: بناء مخطط Litematica حقيقي بالكامل (رفع + إعطاء مواد + بناء + مراقبة)
export default async function (h) {
  const mats = (process.env.LITE_MATS || 'birch_trapdoor:28,dark_oak_log:28,mud_brick_wall:24,birch_slab:13,birch_stairs:12,stripped_dark_oak_log:9,birch_fence:8,birch_fence_gate:4,dark_oak_stairs:4,dark_oak_trapdoor:3,glass_pane:3,lantern:1').split(',');
  const X = parseInt(process.env.X || '-35'), Y = parseInt(process.env.Y || '101'), Z = parseInt(process.env.Z || '-363');
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  await h.qcmd('/gamemode survival Tester9');
  await h.sleep(400);
  for (const m of mats) {
    const [name, cnt] = m.split(':');
    await h.qcmd('/give Tester9 ' + name + ' ' + cnt);
    await h.sleep(250);
  }
  await h.sleep(800);
  const inv = h.detail() ? h.detail().inv : [];
  console.log('INV AFTER GIVE:', JSON.stringify(inv));
  let n = h.logCount();
  h.s.emit('lite:build', { id: h.id, x: X, y: Y, z: Z, rot: 0 });
  console.log('BUILD STARTED at', X, Y, Z);
  for (let i = 0; i < 28; i++) {
    await h.sleep(3000);
    const b = h.bot();
    const d = h.detail();
    const l = await h.logText(n, 3);
    console.log('t=' + ((i + 1) * 3) + 's pos=' + JSON.stringify(b.pos) + ' mode=' + b.mode + ' task=' + b.task + ' held=' + (d && d.held) + ' free=' + (d && d.free) + ' | ' + l.replace(/\n/g, ' || '));
    if (lite && lite.building === false && i > 1) { console.log('LITE STATE:', JSON.stringify({ building: lite.building, done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, cursor: lite.cursor })); break; }
    const logs = h.logs(n);
    if (logs.some((e) => /انتهى البناء|اكتمل البناء|تم البناء|توقف البناء|لا توجد مواد|فشل/.test(e.text))) break;
  }
  console.log('FINAL LOGS:\n' + (await h.logText(n, 15)));
  console.log('FINAL LITE:', JSON.stringify(lite));
}
