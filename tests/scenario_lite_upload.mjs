// سيناريو: رفع مخطط Litematica حقيقي + فحصه + طباعة المواد المطلوبة
import fs from 'fs';
export default async function (h) {
  const FILE = process.env.LITE_FILE || '/tmp/lite/small-hut-1.litematic';
  const buf = fs.readFileSync(FILE);
  const data = buf.toString('base64');
  let lite = null;
  h.s.on('lite', (d) => { if (d && d.id === h.id) lite = d; });
  let n = h.logCount();
  h.s.emit('lite:upload', { id: h.id, name: FILE.split('/').pop(), data });
  await h.waitLog((t) => /محلل|تحليل|فشل/.test(t), 15000, n);
  await h.sleep(600);
  console.log('UPLOAD LOGS:\n' + (await h.logText(n, 6)));
  console.log('LITE:', JSON.stringify(lite && { name: lite.name, blocks: lite.blocks, layers: lite.layers, mats: lite.mats }));
  const x = parseInt(process.env.X || '-35'), y = parseInt(process.env.Y || '101'), z = parseInt(process.env.Z || '-363');
  n = h.logCount();
  h.s.emit('lite:check', { id: h.id, x, y, z, rot: 0 });
  await h.sleep(2500);
  console.log('CHECK LOGS:\n' + (await h.logText(n, 12)));
  await h.sleep(800);
  console.log('LITE AFTER CHECK:', JSON.stringify(lite && { blocks: lite.blocks, layers: lite.layers, origin: lite.origin, need: lite.need, mats: lite.mats }));
  h.s.emit('lite', null);
}
