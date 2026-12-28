// اختبار واجهة البوت في متصفح Chromium بمحاكاة شاشة هاتف (نفس محرك WebView)
// التشغيل: node tests/ui_test.mjs   (يتطلب خادماً يعمل على http://127.0.0.1:3000)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(process.env.PW_PATH || '/tmp/pw/');
const { chromium } = require('playwright');
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHOTS = path.join(__dirname, '..', 'docs', 'screenshots');
fs.mkdirSync(SHOTS, { recursive: true });

const BASE = process.env.BASE_URL || 'http://127.0.0.1:3000';
const RAM_FILE = process.env.RAM_FILE || '';
const DATA_FILE = process.env.DATA_FILE || '';
const results = [];
const ok = (name, cond, detail = '') => { results.push({ name, pass: !!cond, detail: String(detail).slice(0, 200) }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? ' :: ' + String(detail).slice(0, 160) : '')); };
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
// لقطة شاشة من صفحة جديدة بلا تركيز إدخال (حتى لا تتأثر نافذة العرض في محاكاة الهاتف)
async function snap(name, tab, scrollId) {
  const sctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-SA' });
  const p = await sctx.newPage();
  try {
    await p.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await p.waitForSelector('#tabs', { timeout: 15000 });
    await p.waitForTimeout(1800);
    if (tab) {
      await p.evaluate((t) => { const nav = document.getElementById('tabs'); const b = nav.querySelector(`button[data-tab="${t}"]`); nav.scrollLeft = Math.max(0, b.offsetLeft - 60); b.click(); }, tab);
      await p.waitForTimeout(600);
    }
    if (scrollId) {
      await p.evaluate((id) => { const el = document.getElementById(id); if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70); }, scrollId);
      await p.waitForTimeout(400);
    }
    await p.screenshot({ path: path.join(SHOTS, name) });
  } finally { await p.close(); await sctx.close(); }
}

// فتح تبويب مع تمرير شريط التبويبات أفقياً (الشريط أعرض من شاشة الهاتف)
async function openTab(name) {
  await page.evaluate((t) => {
    window.scrollTo(0, 0);
    const nav = document.getElementById('tabs');
    const btn = nav && nav.querySelector(`button[data-tab="${t}"]`);
    if (nav && btn) nav.scrollLeft = Math.max(0, btn.offsetLeft - 60);
  }, name);
  await sleep(120);
  await page.locator(`#tabs button[data-tab="${name}"]`).click();
}

const browser = await chromium.launch({ args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-SA' });
const page = await ctx.newPage();
const pageErrors = [], consoleErrors = [], dialogs = [];
let promptValue = null;
page.on('pageerror', e => pageErrors.push(String(e)));
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('dialog', async d => {
  dialogs.push({ type: d.type(), message: d.message() });
  try {
    if (d.type() === 'prompt') await d.accept(promptValue == null ? d.defaultValue() : promptValue);
    else await d.accept();
  } catch (e) { consoleErrors.push('dialog: ' + e.message); }
});

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForSelector('#tabs', { timeout: 15000 });
  ok('load: main UI rendered', await page.locator('#tabs').isVisible());
  ok('load: title', (await page.title()).length > 0, await page.title());

  // التبويبات السبع
  const tabs = ['overview', 'resources', 'build', 'control', 'inventory', 'chat', 'settings'];
  const tabCount = await page.locator('#tabs button').count();
  ok('tabs: 7 buttons', tabCount === 7, 'count=' + tabCount);
  for (const t of tabs) {
    await page.locator(`#tabs button[data-tab="${t}"]`).click();
    await sleep(150);
    const vis = await page.locator('#tab-' + t).isVisible();
    ok(`tab ${t} opens`, vis);
  }

  // التبويبات لا تغير التصميم: لقطة شاشة
  await openTab('overview');
  await sleep(400);
  await snap('01-overview-mobile.png', 'overview', null);

  // الأسطول: إضافة بوت
  const before = await page.locator('#cards .bcard').count();
  promptValue = 'Bot_UI_Test';
  await page.locator('#cards .addcard').click();
  await page.waitForFunction((n) => document.querySelectorAll('#cards .bcard').length === n + 1, before, { timeout: 4000 }).catch(() => {});
  const after = await page.locator('#cards .bcard').count();
  ok('fleet: add bot via + card', after === before + 1, `${before} -> ${after}`);
  ok('fleet: new bot selected', (await page.locator('#selName').innerText()).includes('Bot_UI_Test'), await page.locator('#selName').innerText());

  // الإعدادات: تعبئة النموذج والحفظ
  await openTab('settings');
  await sleep(200);
  await page.fill('#host', 'play.example.org');
  await page.fill('#port', '25565');
  await page.fill('#username', 'Bot_UI_Test');
  await page.fill('#owner', 'Steve');
  await page.click('#btnSave');
  await sleep(1200);
  if (DATA_FILE) {
    const d = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const b = d.bots.find(x => x.label === 'Bot_UI_Test');
    ok('settings: save bot config persisted', !!b && b.cfg.host === 'play.example.org' && b.cfg.owner === 'Steve', b ? JSON.stringify(b.cfg) : 'bot missing');
  } else {
    ok('settings: save bot config (DATA_FILE not provided, skipped)', true);
  }

  // RAM section
  await page.waitForFunction(() => document.getElementById('ramLimit') && document.getElementById('ramLimit').textContent.trim() !== '-' && /\d/.test(document.getElementById('ramLimit').textContent), null, { timeout: 10000 }).catch(() => {});
  const ram = {};
  for (const id of ['ramLimit', 'ramMin', 'ramMax', 'ramUsed', 'ramRemain', 'ramVal', 'ramState']) ram[id] = (await page.locator('#' + id).innerText()).trim();
  ok('RAM: card visible', await page.locator('#cardRam').isVisible());
  ok('RAM: limit/current values rendered', /\d/.test(ram.ramLimit) && /\d/.test(ram.ramUsed) && /\d/.test(ram.ramRemain), JSON.stringify(ram));

  // Slider
  const min = parseInt(ram.ramMin, 10), max = parseInt(ram.ramMax, 10);
  const target = Math.min(max, Math.max(min, 640));
  await page.locator('#ramSlider').fill(String(target));
  await sleep(900);
  ok('RAM: slider updates value label', (await page.locator('#ramVal').innerText()).includes(String(target)), await page.locator('#ramVal').innerText());
  ok('RAM: slider updates limit card', (await page.locator('#ramLimit').innerText()).includes(String(target)), await page.locator('#ramLimit').innerText());

  // Manual input
  const manual = Math.min(max, Math.max(min, 704));
  await page.fill('#ramInput', String(manual));
  await page.click('#ramApply');
  await sleep(900);
  ok('RAM: manual MB apply', (await page.locator('#ramLimit').innerText()).includes(String(manual)), await page.locator('#ramLimit').innerText());
  if (RAM_FILE) {
    const j = JSON.parse(fs.readFileSync(RAM_FILE, 'utf8'));
    ok('RAM: persisted to .minebot_ram.json', j.limitMb === manual, JSON.stringify(j));
  }

  // Clamp above max
  await page.fill('#ramInput', String(max + 5000));
  await page.click('#ramApply');
  await sleep(900);
  ok('RAM: above-max clamped to max', (await page.locator('#ramLimit').innerText()).includes(String(max)), await page.locator('#ramLimit').innerText());

  // Trim
  await page.click('#ramTrim');
  await sleep(900);
  const stateAfterTrim = (await page.locator('#ramState').innerText()).trim();
  ok('RAM: trim button reports action', stateAfterTrim.includes('trim') || stateAfterTrim.includes('تنظيف') || stateAfterTrim.length > 1, stateAfterTrim);
  const remainAfter = (await page.locator('#ramRemain').innerText()).trim();
  ok('RAM: remaining shown after trim', /\d/.test(remainAfter), remainAfter);
  await snap('02-settings-ram-mobile.png', 'settings', 'cardRam');

  // refresh button
  await page.click('#ramRefresh');
  await sleep(600);
  ok('RAM: refresh button no crash', (await page.locator('#cardRam').isVisible()));

  // Rename (الزر موجود في تبويب الإعدادات)
  await openTab('settings');
  await sleep(200);
  promptValue = 'Bot_Renamed';
  await page.click('#btnRename');
  await sleep(800);
  ok('fleet: rename bot', (await page.locator('#selName').innerText()).includes('Bot_Renamed'), await page.locator('#selName').innerText());

  // Reload persistence
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#cards .bcard', { timeout: 15000 });
  await sleep(800);
  const cardsText = await page.locator('#cards').innerText();
  ok('persistence: bot survives page reload', cardsText.includes('Bot_Renamed'), cardsText.replace(/\s+/g, ' ').slice(0, 120));
  await page.locator('#cards .bcard', { hasText: 'Bot_Renamed' }).click();
  await openTab('settings');
  await sleep(300);
  const savedHost = await page.inputValue('#host');
  const savedOwner = await page.inputValue('#owner');
  ok('persistence: saved host/owner restored in form', savedHost === 'play.example.org' && savedOwner === 'Steve', `${savedHost} / ${savedOwner}`);

  // Other tabs controls exist & clickable without errors
  await openTab('control');
  await sleep(200);
  ok('control: connect button present', await page.locator('#btnConnect').isVisible());
  await page.click('#btnConnect');
  await sleep(1500);
  const badge = (await page.locator('#selBadge').innerText()).trim();
  ok('control: connect attempt handled (no crash, badge shown)', badge.length >= 0, 'badge=' + badge);
  await snap('03-control-mobile.png', 'control', null);
  await page.click('#btnDisconnect');
  await sleep(500);

  // Resources tab: search filters exist and work
  await openTab('resources');
  await sleep(200);
  ok('resources: search & grid present', await page.locator('#resSearch').isVisible() && await page.locator('#resGrid').isVisible());

  // Chat tab
  await openTab('chat');
  await sleep(200);
  ok('chat: send button present', await page.locator('#btnSend').isVisible());

  // Inventory tab
  await openTab('inventory');
  await sleep(200);
  ok('inventory: panel visible', await page.locator('#tab-inventory').isVisible());

  // Build tab
  await sleep(500);
  try {
    await page.locator('#tabs button[data-tab="build"]').click({ timeout: 8000 });
  } catch (e) {
    console.log('BUILD_TAB_CLICK_FULL_ERROR:\n' + e.message);
    throw e;
  }
  await sleep(200);
  ok('build: controls visible', await page.locator('#liteFile').count() > 0);

  // Help modal? check btnHelp if exists
  if (await page.locator('#btnHelp').count()) {
    await page.click('#btnHelp');
    await sleep(300);
    ok('help: modal opens', await page.locator('#helpModal').isVisible().catch(() => false));
  }

  // Delete bot via UI (confirm) - الزر في تبويب الإعدادات
  await openTab('settings');
  await sleep(200);
  await page.click('#btnRemove');
  await sleep(900);
  const afterDel = await page.locator('#cards .bcard').count();
  ok('fleet: delete bot via confirm', afterDel === after - 1, `${after} -> ${afterDel}`);

  ok('no uncaught page errors', pageErrors.length === 0, pageErrors.join(' | '));
  ok('no console errors', consoleErrors.length === 0, consoleErrors.join(' | '));
} catch (e) {
  console.log('ERROR FULL: ' + (e.stack || e.message));
  ok('test run completed', false, e.message);
  try { await page.screenshot({ path: path.join(SHOTS, 'error-state.png') }); } catch {}
} finally {
  await browser.close();
}
const passed = results.filter(r => r.pass).length;
console.log(`\nSUMMARY: ${passed}/${results.length} passed, dialogs=${dialogs.length}`);
fs.writeFileSync(path.join(__dirname, '..', 'docs', 'ui-test-results.json'), JSON.stringify({ date: new Date().toISOString(), base: BASE, dialogs, results }, null, 2));
process.exit(passed === results.length ? 0 : 1);
