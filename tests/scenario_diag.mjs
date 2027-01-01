// سيناريو تشخيص سريع: طباعة حالة البوت والبناء وآخر السجلات
export default async function (h) {
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  await h.sleep(1500);
  const b = h.bot();
  console.log('BOT:', JSON.stringify(b));
  console.log('LITE:', JSON.stringify(lite && { done: lite.done, skipped: lite.skipped, wrong: lite.wrong, total: lite.blocks, building: lite.building, paused: lite.paused, cursor: lite.cursor, layers: lite.layers }));
  console.log('LOGS:\n' + (await h.logText(0, 12)).replace(/\n/g, '\n'));
  console.log('READY:', JSON.stringify(h.detail() && { mode: h.detail().mode, inv: h.detail().inv }).slice(0, 400));
}
