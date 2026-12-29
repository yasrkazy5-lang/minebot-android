// سيناريو: إكمال البناء الجاري (توفير النواقص) ومراقبة النتيجة
export default async function (h) {
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  await h.qcmd('/gamemode survival Tester9');
  await h.sleep(300);
  for (const g of ['/give Tester9 cobblestone 32', '/give Tester9 diamond_pickaxe', '/give Tester9 diamond_axe', '/give Tester9 diamond_shovel', '/give Tester9 oak_planks 64']) { await h.qcmd(g); await h.sleep(250); }
  await h.sleep(1000);
  console.log('STATE1:', JSON.stringify(lite && { building: lite.building, paused: lite.paused, done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, cursor: lite.cursor, missing: lite.missing }));
  let n = h.logCount();
  let last = '';
  for (let i = 0; i < 30; i++) {
    await h.sleep(3000);
    const b = h.bot();
    const l = (await h.logText(n, 1)).replace(/\n/g, ' ').slice(0, 120);
    console.log('t+' + ((i + 1) * 3) + 's pos=' + JSON.stringify(b.pos) + ' mode=' + b.mode + ' | ' + l);
    if (lite && lite.building === false && i > 0) break;
    if (h.logs(n).some((e) => /انتهى البناء/.test(e.text))) break;
  }
  console.log('FINAL LITE:', JSON.stringify(lite && { done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.total, layers: lite.layers, building: lite.building, paused: lite.paused, cursor: lite.cursor, missing: lite.missing }));
  console.log('LAST LOGS:\n' + (await h.logText(n, 10)));
  // فحص عينة بلوكات في العالم عبر أوامر السيرفر
  for (const c of ['/data get block -31 101 -359', '/data get block -32 102 -359', '/data get block -34 103 -359', '/execute if block -35 101 -363 #minecraft:logs run say LOG1']) {
    const r = await h.qcmd(c);
    await h.sleep(500);
    console.log('CMD', c, '->', (await h.logText(n, 1)).replace(/\n/g, ' ').slice(0, 160));
  }
}
