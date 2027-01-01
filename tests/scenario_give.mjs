// سيناريو: توفير مواد إضافية للبناء المتوقف ثم مراقبة الإكمال
export default async function (h) {
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  const mats = (process.env.GIVE_MATS || 'birch_trapdoor:16,dark_oak_trapdoor:8,birch_stairs:16,birch_slab:8,dark_oak_stairs:8,birch_fence:8,birch_fence_gate:4,cobblestone:32,stripped_dark_oak_log:16,dark_oak_log:16,mud_brick_wall:16,glass_pane:8,lantern:4,dark_oak_door:2').split(',');
  for (const m of mats) { const [n, c] = m.split(':'); await h.qcmd('/give Tester9 ' + n + ' ' + c, 250); }
  console.log('GAVE');
  const n = h.logCount();
  for (let i = 0; i < 70; i++) {
    await h.sleep(3000);
    const b = h.bot();
    if (h.logs(n).some((e) => /انتهى البناء/.test(e.text)) || (lite && lite.building === false && i > 0)) { console.log('ENDED at', (i + 1) * 3); break; }
    if (i % 5 === 4) console.log('t+' + ((i + 1) * 3) + 's pos=' + JSON.stringify(b.pos) + ' mode=' + b.mode + ' done=' + (lite && lite.done) + ' last=' + (await h.logText(n, 1)).slice(0, 80));
  }
  console.log('FINAL:', JSON.stringify(lite && { done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.blocks, building: lite.building, paused: lite.paused, missing: lite.missing }));
  console.log('LAST LOGS:\n' + (await h.logText(n, 8)));
}
