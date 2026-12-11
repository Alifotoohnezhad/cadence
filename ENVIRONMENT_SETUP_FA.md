# راهنمای تنظیم محیط و متغیرهای محیطی (`ENVIRONMENT_SETUP_FA.md`)

> **هشدار امنیتی:** هرگز فایل `.env.local` یا هیچ کلید API واقعی را در Git کامیت نکنید. فایل `.env.example` صرفاً حاوی مقادیر نمونه (Placeholder) است.

---

## ۱. جدول متغیرهای محیطی
| متغیر | محیط استفاده | الزامی؟ | توضیح |
| --- | --- | --- | --- |
| `NODE_ENV` | سرور | بله | در لوکال `development` و در Production مقدار `production` |
| `NEXT_PUBLIC_APP_URL` | کلاینت و سرور | بله | آدرس عمومی اپلیکیشن (مثلاً `http://localhost:3000` یا `https://cadence.yourdomain.com`) |
| `NEXT_PUBLIC_DEFAULT_LOCALE` | کلاینت و سرور | خیر | زبان پیش‌فرض (`en` یا `fa`) |
| `MONGODB_URI` | صرفاً سرور | بله | رشته اتصال MongoDB لوکال (`mongodb://127.0.0.1:27017/cadence`) یا MongoDB Atlas |
| `AUTH_SECRET` | صرفاً سرور | بله | کلید ۳۲+ کاراکتری تصادفی برای امضای Auth.js و Access Token (تولید با `npx auth secret`) |
| `AUTH_URL` | صرفاً سرور | بله در Prod | آدرس کانونیکال اپلیکیشن برای Auth.js (در لوکال `http://localhost:3000`، در Prod آدرس HTTPS دامنه) |
| `AUTH_TRUST_HOST` | صرفاً سرور | بله در لوکال `start` | در اجرای محلی `npm run start` مقدار `true`؛ در Production فقط پشت Reverse Proxy مطمئن `true` و در غیر این صورت `false` |
| `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | صرفاً سرور | اختیاری | کلیدهای OAuth گوگل (Callback: `<AUTH_URL>/api/auth/callback/google`) |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | صرفاً سرور | اختیاری | کلیدهای OAuth گیت‌هاب (Callback: `<AUTH_URL>/api/auth/callback/github`) |
| `RESEND_API_KEY` | صرفاً سرور | اختیاری (الزامی برای ارسال ایمیل واقعی) | کلید API سرویس Resend — **هرگز** با پیشوند `NEXT_PUBLIC_` تعریف نشود |
| `EMAIL_FROM` | صرفاً سرور | اختیاری | آدرس فرستنده ایمیل (مثلاً `Cadence <onboarding@resend.dev>` در تست یا `Cadence <noreply@yourdomain.com>` با دامنه تأییدشده) |

---

## ۲. راهنمای اجرای لوکال (Development و Production)

### حالت توسعه (Development):
```bash
npm run dev
```

### حالت تولید محلی (Production — بدون خطای `routesManifest.dataRoutes`):
```bash
npm run build
npm run start
```
> **نکته حیاتی:** اسکریپت `prebuild` (`scripts/clean-next.mjs`) پیش از هر `npm run build` پوشه `.next` قدیمی را پاک می‌کند و `prestart` (`scripts/verify-prod-build.mjs`) پیش از `npm run start` سلامت `.next/routes-manifest.json` و وجود آرایه `dataRoutes` را بررسی می‌کند. اگر بعد از `build` مجدداً `npm run dev` را اجرا کردید، قبل از اجرای دوباره `npm run start` حتماً یک‌بار `npm run build` بزنید.

### آماده‌سازی دیتابیس دمو (اختیاری):
```bash
npm run db:seed
```
