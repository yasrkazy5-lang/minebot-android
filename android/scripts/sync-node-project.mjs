// يجهّز مشروع Node.js داخل أصول تطبيق أندرويد (android/app/src/main/assets/nodejs-project)
// يُشغَّل تلقائياً قبل البناء (محلياً وفي GitHub Actions)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const dest = path.join(root, 'android', 'app', 'src', 'main', 'assets', 'nodejs-project');

// بيانات Bedrock الضخمة (404MB) غير مستخدمة في Java Edition، لكن مكتبة minecraft-data
// تطلب عند التحميل ملفات bedrock/common الصغيرة (features/versions/protocolVersions/legacy)،
// لذلك نُبقي مجلد common فقط ونتجاهل بقية مجلد bedrock.
const BEDROCK_DATA = path.join('node_modules', 'minecraft-data', 'minecraft-data', 'data', 'bedrock');
const BEDROCK_COMMON = path.join(BEDROCK_DATA, 'common');
const SKIP_NAMES = new Set(['.git', '.github', 'android', 'assets', 'snapshots', '.npm', 'docs', 'test', 'tests', '__tests__', '.cache']);

function shouldSkip(rel) {
  const norm = rel.split(path.sep).join(path.sep);
  if (norm === BEDROCK_DATA) return false; // ندخل المجلد للوصول إلى common
  if (norm.startsWith(BEDROCK_DATA + path.sep)) {
    return !(norm === BEDROCK_COMMON || norm.startsWith(BEDROCK_COMMON + path.sep));
  }
  return false;
}

let files = 0, bytes = 0;
function copyDir(src, dst, rel = '') {
  fs.mkdirSync(dst, { recursive: true });
  for (const ent of fs.readdirSync(src, { withFileTypes: true })) {
    const relPath = rel ? path.join(rel, ent.name) : ent.name;
    if (rel === '' && SKIP_NAMES.has(ent.name)) continue;
    if (shouldSkip(relPath)) continue;
    const s = path.join(src, ent.name);
    const d = path.join(dst, ent.name);
    if (ent.isSymbolicLink()) { try { const real = fs.realpathSync(s); if (fs.statSync(real).isDirectory()) copyDir(real, d, relPath); else { fs.copyFileSync(real, d); files++; } } catch { /* تجاهل */ } continue; }
    if (ent.isDirectory()) {
      // لا ننسخ مجلدات الاختبارات والأدلة داخل الحزم
      if (ent.name === '__tests__' || ent.name === 'test' || ent.name === 'tests' || ent.name === 'docs' || ent.name === 'example' || ent.name === 'examples' || ent.name === 'sample' || ent.name === 'samples' || ent.name === 'fixtures' || ent.name === '__fixtures__') continue;
      copyDir(s, d, relPath);
    } else if (ent.isFile()) {
      // نتجاهل ملفات الأنواع والخرائط والأدلة وعينات الاختبار (تمنع تعارض أسماء الأصول في AAPT2) لتقليل الحجم
      if (/\.(md|markdown|map|d\.ts|ts|flow|gyp|cc|cpp|h|gz|nbt|bin|dat)$/i.test(ent.name) && relPath.startsWith('node_modules')) continue;
      if (ent.name === '.DS_Store' || ent.name === 'Thumbs.db') continue;
      fs.copyFileSync(s, d);
      files++;
      bytes += fs.statSync(s).size;
    }
  }
}

fs.rmSync(dest, { recursive: true, force: true });
fs.mkdirSync(dest, { recursive: true });

// 1) كود البوت + package.json
// ملاحظة: أسماء الأصول غير اللاتينية تتحول إلى رموز مشوّهة داخل APK، لذلك يُنسخ ملف السيرفر باسم server.js
fs.copyFileSync(path.join(root, 'بوت_ماين_كرافت.js'), path.join(dest, 'server.js'));
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
pkg.main = 'server.js';
fs.writeFileSync(path.join(dest, 'package.json'), JSON.stringify(pkg, null, 2));
// 2) الاعتماديات
copyDir(path.join(root, 'node_modules'), path.join(dest, 'node_modules'), 'node_modules');
// 3) صورة القطة (أيقونة التطبيق)
const cat = path.join(root, 'assets', 'cat.png');
if (fs.existsSync(cat)) {
  fs.mkdirSync(path.join(dest, 'assets'), { recursive: true });
  fs.copyFileSync(cat, path.join(dest, 'assets', 'cat.png'));
}
fs.writeFileSync(path.join(dest, 'VERSION'), pkg.version + '\n');
console.log(`[sync] ${files} ملف (${(bytes / 1048576).toFixed(1)} MB) -> ${path.relative(root, dest)}`);
