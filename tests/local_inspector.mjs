// مفتش محلي: يتصل بسيرفر Paper محلياً كـ Inspector (op) ويجهّز المنصة أو يفحص البناء
// الاستخدام: PHASE=prep|check LITE_FILE=... X=.. Y=.. Z=.. node tests/local_inspector.mjs
import { createRequire } from 'module';
import { decodeLitematic, refPropsMatch } from './litematic_ref.mjs';
const require = createRequire(import.meta.url);
const mineflayer = require('mineflayer');
const Vec3 = require('vec3');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PHASE = process.env.PHASE || 'prep';
const FILE = process.env.LITE_FILE || '/tmp/lite/small-hut-1.litematic';
const X = parseInt(process.env.X || '0', 10), Y = parseInt(process.env.Y || '100', 10), Z = parseInt(process.env.Z || '0', 10);
const bot = mineflayer.createBot({ host: '127.0.0.1', port: 25565, username: 'Inspector', version: '1.21.11', auth: 'offline' });
bot.on('kicked', (r) => console.log('KICK', JSON.stringify(r).slice(0, 200)));
bot.on('error', (e) => console.log('ERR', e.message));
bot.on('end', () => { console.log('END'); });

const chat = async (t, wait = 250) => { bot.chat(t); await sleep(wait); };

bot.once('spawn', async () => {
  await sleep(2500);
  try {
    if (PHASE === 'prep') {
      await chat('/gamemode creative Inspector', 500);
      await chat('/fill -10 99 -10 10 99 10 stone', 600);
      await chat('/fill -10 100 -10 10 112 10 air', 600);
      await chat('/tp Inspector -5 101 -5 0 0', 600);
      await chat('/tp Tester9 0 100 0 0 0', 600);
      await chat('/gamemode survival Tester9', 300);
      await chat('/effect give Tester9 resistance 9999 10 true', 300);
      await chat('/clear Tester9', 300);
      const mats = (process.env.LITE_MATS || 'birch_trapdoor:28,dark_oak_log:28,mud_brick_wall:24,birch_slab:13,birch_stairs:12,stripped_dark_oak_log:9,birch_fence:8,birch_fence_gate:4,dark_oak_stairs:4,dark_oak_trapdoor:3,glass_pane:3,lantern:1,dark_oak_door:1,cobblestone:32').split(',');
      for (const m of mats) { const [n, c] = m.split(':'); await chat('/give Tester9 ' + n + ' ' + c, 250); }
      await chat('/give Tester9 diamond_pickaxe', 250);
      await chat('/give Tester9 diamond_axe', 250);
      await chat('/give Tester9 iron_pickaxe', 250);
      await chat('/time set day', 300);
      await chat('/weather clear', 300);
      await chat('/gamerule doMobSpawning false', 300);
      console.log('PREP DONE');
    } else if (PHASE === 'check') {
      await chat('/gamemode spectator Inspector', 500);
      // انتظر تحميل التشكات حول البناء
      for (let i = 0; i < 40; i++) { if (bot.blockAt(new Vec3(X, Y, Z))) break; await sleep(500); }
      const ref = await decodeLitematic(FILE);
      const want = new Map();
      for (const e of ref.entries) want.set((X + e.x) + ',' + (Y + e.y) + ',' + (Z + e.z), e);
      const bad = [], missing = [], matches = [];
      for (const [k, e] of want) {
        const b = bot.blockAt(new Vec3(X + e.x, Y + e.y, Z + e.z));
        const got = b ? b.name : 'null';
        if (got !== e.name) { missing.push({ pos: [X + e.x, Y + e.y, Z + e.z], want: e.name, got }); continue; }
        const p = b.getProperties ? b.getProperties() : {};
        if (!refPropsMatch(b, e.props)) {
          const keys = ['facing', 'axis', 'half', 'type', 'open'];
          const w = {}, g = {};
          for (const kk of keys) { if (e.props && e.props[kk] !== undefined) { w[kk] = e.props[kk]; g[kk] = p[kk]; } }
          bad.push({ pos: [X + e.x, Y + e.y, Z + e.z], name: e.name, want: w, got: g });
        } else matches.push(e.name);
      }
      console.log('REF BLOCKS:', ref.entries.length, 'OK:', matches.length, 'MISSING/WRONG:', missing.length, 'BAD PROPS:', bad.length);
      const byType = {};
      for (const x of bad) { const k = x.name + ' ' + JSON.stringify(x.want) + ' -> ' + JSON.stringify(x.got); byType[k] = (byType[k] || 0) + 1; }
      console.log('BAD BY TYPE:', JSON.stringify(byType, null, 1).slice(0, 3000));
      console.log('MISSING LIST:', JSON.stringify(missing.slice(0, 40)));
    }
  } catch (e) { console.log('PHASE ERROR', e.message); }
  bot.quit();
  setTimeout(() => process.exit(0), 500);
});
