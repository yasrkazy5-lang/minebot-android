// سيناريو: التحقق من صلاحية op وإعداد بيئة الاختبار (كريتف/نهار/مسطح)
export default async function (h) {
  let r = await h.qcmd('/list');
  console.log('list resp:', JSON.stringify(r));
  let n = h.logCount();
  r = await h.qcmd('/gamemode creative Tester9');
  console.log('gamemode resp:', JSON.stringify(r));
  await h.sleep(800);
  console.log(h.logs(n).map((e) => e.type + ':' + e.text).join(' | '));
  r = await h.qcmd('/time set day');
  await h.sleep(500);
  r = await h.qcmd('/weather clear');
  await h.sleep(500);
  r = await h.qcmd('/difficulty peaceful');
  await h.sleep(500);
  r = await h.qcmd('/effect give Tester9 resistance 999999 4 true');
  await h.sleep(500);
  r = await h.qcmd('/effect give Tester9 regeneration 999999 4 true');
  await h.sleep(500);
  // منصة اختبار عالية مسطحة
  n = h.logCount();
  r = await h.qcmd('/fill -16 150 -16 16 150 16 stone');
  await h.sleep(400);
  r = await h.qcmd('/fill -16 151 -16 16 158 16 air');
  await h.sleep(400);
  r = await h.qcmd('/tp Tester9 0 152 0 0 0');
  await h.sleep(2500);
  console.log('last logs:', await h.logText(n, 12));
  const b = h.bot();
  console.log('bot state:', JSON.stringify({ status: b.status, pos: b.pos, health: b.health, food: b.food, gameMode: b.gameMode }));
  // فحص القائمة
  const n2 = h.logCount();
  r = await h.qcmd('/seed');
  await h.sleep(400);
  console.log('seed resp:', JSON.stringify(r));
}
