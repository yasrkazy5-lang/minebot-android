// سيناريو: تجهيز منصة اختبار قرب نقطة انتشار محمّلة + أدوات وبناة اختبار
export default async function (h) {
  const say = (x) => console.log(x);
  const run = async (c, wait = 600) => {
    const r = await h.qcmd(c);
    await h.sleep(wait);
    return r;
  };
  await run('/gamemode creative Tester9');
  await run('/effect give Tester9 resistance 999999 4 true');
  await run('/effect give Tester9 regeneration 999999 4 true');
  await run('/tp Tester9 -28 90 -356');
  await h.sleep(3500);
  let b = h.bot();
  say('pos after tp: ' + JSON.stringify(b.pos));
  // منصة عند y=100 حول (-28,-356)
  const n0 = h.logCount();
  await run('/fill -40 100 -368 -16 100 -344 stone', 800);
  await run('/fill -40 101 -368 -16 106 -344 air', 800);
  await run('/tp Tester9 -28 101 -356 0 0', 2500);
  b = h.bot();
  say('pos on platform: ' + JSON.stringify(b.pos));
  // الوضع survival للاختبارات الطبيعية
  await run('/gamemode survival Tester9', 1000);
  // أدوات ومواد
  for (const g of [
    '/give Tester9 diamond_pickaxe', '/give Tester9 diamond_axe', '/give Tester9 diamond_shovel', '/give Tester9 diamond_sword',
    '/give Tester9 iron_helmet', '/give Tester9 iron_chestplate', '/give Tester9 iron_leggings', '/give Tester9 iron_boots',
    '/give Tester9 dirt 64', '/give Tester9 oak_planks 64', '/give Tester9 torch 32', '/give Tester9 bread 16', '/give Tester9 cobblestone 64',
  ]) await run(g, 350);
  await h.sleep(1200);
  const b2 = h.bot();
  say('state: ' + JSON.stringify({ status: b2.status, pos: b2.pos, health: b2.health, food: b2.food, mode: b2.mode }));
  say('errors: ' + JSON.stringify(h.errs(n0)));
  say('logs: ' + (await h.logText(n0, 8)));
}
