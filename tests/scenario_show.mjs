// سيناريو: نقل اللاعب Ahmed لرؤية البيت المبني
export default async function (h) {
  await h.sleep(6000);
  await h.qcmd('/tp Ahmed -31 105 -350 180 15');
  await h.sleep(600);
  await h.qcmd('/effect give Ahmed night_vision 120 0 true');
  await h.sleep(600);
  console.log((await h.logText(h.logCount() - 4, 4)));
}
