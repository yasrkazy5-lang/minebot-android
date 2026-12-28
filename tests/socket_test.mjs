// يتطلب حزمة socket.io-client (مثال: npm i -D socket.io-client)
let io; try { ({ io } = require('socket.io-client')); } catch { ({ io } = require(process.env.SOCKET_IO_CLIENT || 'socket.io-client')); }
const fs = require('fs');
const URL = 'http://127.0.0.1:3000';
const s = io(URL, { transports: ['websocket'] });
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const once = (ev) => new Promise((res) => s.once(ev, res));
(async () => {
  const init = await once('init');
  ok(Array.isArray(init.fleet) && init.fleet.length === 1, 'init fleet has default bot');
  const ram0 = await new Promise((res) => { s.once('ram', res); s.emit('ram:get'); });
  ok(ram0.limitMb === 512 && ram0.minMb === 128 && ram0.maxMb >= 512, 'ram stats range: ' + JSON.stringify({ l: ram0.limitMb, min: ram0.minMb, max: ram0.maxMb }));
  ok(ram0.usedMb > 0 && ram0.remainingMb > 0 && typeof ram0.pct === 'number', 'ram used/remaining present: used=' + ram0.usedMb + ' remain=' + ram0.remainingMb);
  ok(ram0.gcAvailable === true, 'gc available');

  // add bot
  s.emit('addBot', { label: 'TestBot2', host: '127.0.0.1', port: 25565, owner: 'Steve', username: 'BotTwo', version: '1.20.4' });
  const sel = await once('selected');
  ok(typeof sel === 'string' && sel !== init.sel, 'addBot selects new bot');
  const fleet1 = await once('fleet');
  const b2 = fleet1.find((x) => x.id === sel);
  ok(!!b2 && b2.cfg.username === 'BotTwo' && b2.cfg.owner === 'Steve', 'new bot fields saved');

  // update bot validation
  s.emit('updateBot', { id: sel, host: 'mc.example.com', port: 25570, username: 'BotTwo', owner: 'Alex', owners: 'A, B', version: '1.20.4' });
  await new Promise(r => setTimeout(r, 300));
  const fleet2 = await once('fleet');
  const b3 = fleet2.find((x) => x.id === sel);
  ok(b3.cfg.host === 'mc.example.com' && b3.cfg.port === 25570 && b3.cfg.owners.length === 2, 'updateBot applied');

  // setting toggle
  s.emit('setting', { id: sel, key: 'autoEat', value: false });
  await new Promise(r => setTimeout(r, 300));
  const fleet3 = await once('fleet');
  ok(fleet3.find((x) => x.id === sel).settings.autoEat === false, 'setting toggle applied');

  // bad setting key ignored
  s.emit('setting', { id: sel, key: 'evil', value: true });
  s.emit('setting', { id: sel, key: 'ramLimit', value: 999999 });
  await new Promise(r => setTimeout(r, 200));

  // ram set
  const ramSet = await new Promise((res) => { s.once('ram', res); s.emit('ram:set', { limitMb: 300 }); });
  ok(ramSet.limitMb === 300, 'ram:set to 300 -> ' + ramSet.limitMb);
  const ramFile = JSON.parse(fs.readFileSync('/tmp/mbtest/home/.minebot_ram.json', 'utf8'));
  ok(ramFile.limitMb === 300, 'ram persisted to file: ' + JSON.stringify(ramFile));
  // clamp low
  const ramLow = await new Promise((res) => { s.once('ram', res); s.emit('ram:set', { limitMb: 1 }); });
  ok(ramLow.limitMb === ramLow.minMb, 'ram below min clamped -> ' + ramLow.limitMb);
  const ramHigh = await new Promise((res) => { s.once('ram', res); s.emit('ram:set', { limitMb: 999999 }); });
  ok(ramHigh.limitMb === ramHigh.maxMb, 'ram above max clamped -> ' + ramHigh.limitMb);
  // trim
  const ramTrim = await new Promise((res) => { s.once('ram', res); s.emit('ram:trim'); });
  ok(ramTrim.enforce.trims >= 1 && ramTrim.enforce.gcRuns >= 1, 'manual trim ran gc: trims=' + ramTrim.enforce.trims + ' gc=' + ramTrim.enforce.gcRuns);

  // command on disconnected bot -> error log only, no crash
  const logP = once('log');
  s.emit('cmd', { id: sel, name: 'status' });
  const lg = await logP;
  ok(lg.type === 'err' && lg.text.includes('غير متصل'), 'cmd on disconnected bot reports error');

  // chat validation
  s.emit('chat', { id: sel, text: 'hello' });
  await new Promise(r => setTimeout(r, 200));

  // connectBot to unreachable server -> connecting then disconnect/reconnect; ensure no crash
  s.emit('connectBot', sel);
  await new Promise(r => setTimeout(r, 2500));
  s.emit('disconnectBot', sel);
  await new Promise(r => setTimeout(r, 500));
  const fleet4 = await once('fleet');
  ok(fleet4.find((x) => x.id === sel).status === 'disconnected', 'connect/disconnect handled without crash');

  // rename
  s.emit('rename', { id: sel, label: 'Renamed' });
  await new Promise(r => setTimeout(r, 300));
  const fleet5 = await once('fleet');
  ok(fleet5.find((x) => x.id === sel).label === 'Renamed', 'rename applied');

  // remove bot
  s.emit('removeBot', sel);
  await new Promise(r => setTimeout(r, 300));
  const fleet6 = await once('fleet');
  ok(!fleet6.some((x) => x.id === sel), 'removeBot removes bot');

  // quick command / sched / ench / lite validations should not crash
  s.emit('area:start', { id: init.sel, x1: 'a' });
  s.emit('ench:catalog', { id: init.sel });
  s.emit('lite:upload', { id: init.sel, name: 'x.nbt', data: 'AAAA' });
  s.emit('addSched', { id: init.sel, cmd: 'wood', every: 5, args: ['8'] });
  s.emit('recover:list');
  await new Promise(r => setTimeout(r, 500));
  s.close();
  console.log(fail === 0 ? 'ALL PASS' : ('FAILURES: ' + fail));
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('TEST ERROR', e); process.exit(2); });
