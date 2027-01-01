// فك ترميز مخطط Litematica (.litematic) كمرجع مستقل للاختبار (نفس تطبيع التطبيق)
import fs from 'fs';
import zlib from 'zlib';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const nbt = require('prismarine-nbt');

const longVal = (v) => (BigInt(v[0] >>> 0) << 32n) | BigInt(v[1] >>> 0);

export async function decodeLitematic(file) {
  let buf = fs.readFileSync(file);
  try { buf = zlib.gunzipSync(buf); } catch (_) { /* غير مضغوط */ }
  const { parsed } = await nbt.parse(buf);
  const regions = parsed.value.Regions.value;
  const entries = [];
  for (const rn of Object.keys(regions)) {
    const R = regions[rn].value;
    const sx = Math.abs(Number(R.Size.value.x.value)), sy = Math.abs(Number(R.Size.value.y.value)), sz = Math.abs(Number(R.Size.value.z.value));
    const gx = Math.sign(Number(R.Size.value.x.value)) || 1, gy = Math.sign(Number(R.Size.value.y.value)) || 1, gz = Math.sign(Number(R.Size.value.z.value)) || 1;
    const palRaw = R.BlockStatePalette.value;
    const palArr = Array.isArray(palRaw) ? palRaw : (Array.isArray(palRaw.value) ? palRaw.value : palRaw.value.value);
    const pal = palArr.map((p) => {
      const props = {};
      const pv = p.Properties ? p.Properties.value : null;
      if (pv) for (const k of Object.keys(pv)) props[k] = String(pv[k].value);
      return { name: String(p.Name.value).replace('minecraft:', ''), props: Object.keys(props).length ? props : null };
    });
    const longs = R.BlockStates.value.map(longVal);
    const bits = Math.max(2, Math.ceil(Math.log2(Math.max(2, pal.length))));
    const perLong = Math.floor(64 / bits);
    const vol = sx * sy * sz;
    const spanning = longs.length === Math.ceil((vol * bits) / 64);
    const B = BigInt(bits);
    const mask = (1n << B) - 1n;
    const bx = Number(R.Position.value.x.value), by = Number(R.Position.value.y.value), bz = Number(R.Position.value.z.value);
    for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) for (let x = 0; x < sx; x++) {
      const i = (y * sz + z) * sx + x;
      let raw;
      if (spanning) {
        const o = BigInt(i) * B;
        const li = Number(o >> 6n), sh = o & 63n;
        let v = BigInt.asUintN(64, longs[li]) >> sh;
        if (sh + B > 64n) v |= BigInt.asUintN(64, longs[li + 1]) << (64n - sh);
        raw = v;
      } else {
        raw = BigInt.asUintN(64, longs[Math.floor(i / perLong)]) >> BigInt((i % perLong) * bits);
      }
      const p = pal[Number(raw & mask)];
      if (!p || p.name === 'air' || p.name === 'cave_air' || p.name === 'void_air') continue;
      entries.push({ x: bx + x * gx, y: by + y * gy, z: bz + z * gz, name: p.name, props: p.props });
    }
  }
  let mx = Infinity, my = Infinity, mz = Infinity;
  for (const e of entries) { mx = Math.min(mx, e.x); my = Math.min(my, e.y); mz = Math.min(mz, e.z); }
  for (const e of entries) { e.x -= mx; e.y -= my; e.z -= mz; }
  let maxY = 0; for (const e of entries) maxY = Math.max(maxY, e.y);
  return { entries, layers: maxY + 1 };
}

// مقارنة الخصائص التي يتحكم بها التطبيق
export function refPropsMatch(bl, want) {
  if (!want) return true;
  const have = bl.getProperties ? bl.getProperties() : (bl._properties || {});
  for (const k of ['facing', 'axis', 'half', 'type', 'open']) {
    if (want[k] === undefined || have[k] === undefined) continue;
    if (k === 'half' && !/_stairs$|_trapdoor$/.test(bl.name)) continue;
    if (k === 'type' && !/_slab$/.test(bl.name)) continue;
    if (k === 'open' && !/_trapdoor$|_fence_gate$|_door$/.test(bl.name)) continue;
    if (String(have[k]) !== String(want[k])) return false;
  }
  return true;
}
