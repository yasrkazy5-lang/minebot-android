# MineBot — أسطول بوتات ماين كرافت (تطبيق Android)

تحويل كامل لبوت ماين كرافت (`بوت_ماين_كرافت.js`) إلى تطبيق Android حقيقي قابل للتثبيت (APK)، مع الحفاظ على واجهة الويب الأصلية 100% (نفس HTML/CSS/الألوان/ترتيب العناصر) وإضافة قسم **RAM تخصيص الذاكرة** داخل صفحة الإعدادات.

- **المستودع:** https://github.com/yasrkazy5-lang/minebot-android
- **أحدث نسخة APK:** https://github.com/yasrkazy5-lang/minebot-android/releases/latest

## كيف يعمل التطبيق؟

| الطبقة | الوصف |
|---|---|
| `MainActivity.kt` | يشغّل واجهة WebView على `http://127.0.0.1:3000`، ويجهّز ملفات المشروع من الأصول إلى `filesDir` (أول تشغيل فقط)، ثم يشغّل Node.js داخل نفس العملية عبر `node-bridge` + `node-runtime` (Node 24.2، ARM64-v8a فقط). تتولى WebView نوافذ `alert/confirm/prompt` ورفع الملفات (مخططات Litematica وصورة الأيقونة) وحفظ اللقطات. |
| `BotService.kt` | خدمة أمامية (Foreground Service) مع `PARTIAL_WAKE_LOCK` تُبقي البوتات حية في الخلفية قدر الإمكان. |
| `بوت_ماين_كرافت.js` | نفس السيرفر الأصلي (Express + Socket.IO + Mineflayer) مع إصلاحات وتحسينات. في وضع التطبيق (`MINEBOT_ANDROID=1`) يتجاوز شاشة الدخول للطلبات المحلية فقط. |
| `android/scripts/sync-node-project.mjs` | ينسخ السيرفر والاعتماديات وصورة القطة إلى `android/app/src/main/assets/nodejs-project` قبل البناء (يُستدعى تلقائياً في CI). |

> ملاحظة: الواجهة الأصلية كانت مدمجة داخل السيرفر وتُخدَم عبر `http://127.0.0.1:3000`؛ التطبيق يعرضها في WebView بدون أي تغيير في التصميم. الإضافة الوحيدة هي بطاقة RAM في تبويب الإعدادات.

## المتطلبات

- جهاز Android **ARM64 (arm64-v8a)** بإصدار **7.0 (API 24) أو أحدث**.
- اتصال إنترنت للاتصال بسيرفرات ماين كرافت.

## التثبيت

1. نزّل ملف `MineBot-v4.1.2.apk` من صفحة [Releases](https://github.com/yasrkazy5-lang/minebot-android/releases/latest).
2. فعّل «تثبيت من مصادر غير معروفة» إن طلب Android ذلك، ثم ثبّت التطبيق.
3. افتح التطبيق؛ يظهر شعار القطة ثم تظهر الواجهة الأصلية مباشرة (أول تشغيل يستغرق ثوانٍ لتجهيز الملفات).

## البناء محلياً

```bash
npm ci
node android/scripts/sync-node-project.mjs
cd android
./gradlew assembleRelease
# الناتج: android/app/build/outputs/apk/release/app-release.apk
```

- JDK 21، Android SDK (platform 36 + build-tools 36.0.0)، Node.js 24.
- التوقيع يستخدم مفتاحاً تجريبياً مرفقاً في `android/app/minebot.keystore` (كلمة السر `minebot2026`). لأنشر التطبيق بنفسك استبدله بمفتاحك الخاص.
- GitHub Actions: `.github/workflows/android.yml` يبني APK عند كل دفعة إلى `main` أو عند إنشاء وسم `v*` (وينشئ Release تلقائياً مع APK).

## الاختبارات

```bash
node tests/ui_test.mjs       # اختبار واجهة شامل (Chromium/Playwright بمقاس هاتف 390x844)
node tests/socket_test.mjs   # اختبار السيرفر REST/Socket.IO وقسم RAM
```

انظر [docs/TEST_REPORT.md](docs/TEST_REPORT.md) لنتائج الاختبار و[docs/FIXES.md](docs/FIXES.md) لقائمة الإصلاحات و[docs/RAM.md](docs/RAM.md) لتفاصيل قسم RAM والمشاكل المعروفة.

## صورة القطة (المصدر والترخيص)

صورة «Funny Face» لقطة مضحكة من ويكيميديا كومنز:
- المؤلفة: Trish Hamme (Reno, Nevada, USA)
- المصدر: https://commons.wikimedia.org/wiki/File:Funny_Face_(8067008276).jpg
- الترخيص: CC BY 2.0 — https://creativecommons.org/licenses/by/2.0/
- التعديلات: قصّ إلى مربع وإزالة الأشرطة السوداء وتغيير الحجم لأيقونة التطبيق وشاشة البداية (`assets/cat.png`، `res/mipmap-*/ic_launcher.png`).

## ملاحظة عن الذاكرة (RAM)

يتحكم Android في الذاكرة النهائية لكل التطبيقات. التطبيق يفرض حداً صلباً على كومة V8 عند تشغيل Node (`--max-old-space-size`) + حاجزاً آمناً فورياً (تنظيف كاشات وGC وإيقاف المهام الثقيلة وفصل البوت عند الضرورة). التفاصيل في [docs/RAM.md](docs/RAM.md).

## سيرفر Aternos التجريبي

- السيرفر: `minebotfleet2026.aternos.me:12493` — Paper 1.21.11 مع **ViaVersion** (يقبل عملاء أحدث حتى 26.4) وخيار Cracked.
- يظهر `MineBot1` في قائمة اللاعبين، ويمكن الدخول من Starling Launcher (26.3) بحساب offline.
