# ممیزی جامع پروژه Cadence (`PROJECT_AUDIT_FA.md`)

## ۱. نمای کلی معماری فعلی
پروژه **Cadence** یک محصول SaaS چندسازمانی (Multi-Tenant) برای مدیریت فضاهای کاری، پروژه‌ها، برد Kanban، صف تأیید نهایی مدیر (Manager Approval Gate)، اعضا و سطوح دسترسی ۵ سطحی (`RBAC`) است که با پشته زیر پیاده‌سازی شده است:
- **Framework:** Next.js `15.5.29` (App Router)
- **Runtime & Language:** React `19.3.1`, TypeScript `5.9.3` (حالت `strict: true` + `noUncheckedIndexedAccess: true`)
- **Styling:** Tailwind CSS `3.4.19` + سیستم توکن متمرکز `src/styles/theme.css` (پالت Royal Amethyst و ۴ پالت قابل تعویض)
- **Database:** MongoDB + Mongoose `8.24.13`
- **Authentication:** Auth.js v5 (`next-auth@5.0.0-beta.25`) + موتور دوتوکنه `HttpOnly` (`Access Token` + `Refresh Token` با چرخش خودکار)
- **State Management:** Redux Toolkit `2.16.0` + React Redux `9.3.1` + RTK Query
- **Internationalization:** `next-intl@3.26.5` با پشتیبانی کامل دوزبانه انگلیسی (`LTR`) و فارسی (`RTL`)

---

## ۲. مشکلات و شکاف‌های شناسایی‌شده در ممیزی اولیه
1. **خطای اجرای Production (`TypeError: routesManifest.dataRoutes is not iterable`):** اجرای `npm run dev` (Turbopack) فایل `.next/routes-manifest.json` را بدون آرایه `dataRoutes` بازنویسی می‌کرد و در اجرای بعدی `npm run start` باعث کرش می‌شد.
2. **اطلاعات کهنه پروفایل (Stale Profile UI):** `WorkspaceLayout` و صفحه `Settings` نام کاربر را از کوکی JWT قدیمی Auth.js (`session.user.name`) می‌خواندند و پس از ویرایش نام در تنظیمات، نام جدید بلافاصله در Sidebar، هدر، صفحه داشبورد و جدول اعضا منعکس نمی‌شد.
3. **متن فنی اضافی در رابط دعوت هم‌تیمی:** پیام `members.emailManualNotice` حاوی توضیحات فنی درباره `RESEND_API_KEY` و `.env.local` بود که در رابط کاربری نمایش داده می‌شد.
4. **بومی‌سازی ناقص اعلان‌ها و دیالوگ‌ها:** ۱۴ کامپوننت از پیام‌های انگلیسی هاردکدشده در `toast.*` استفاده می‌کردند و ۴ بخش هنوز به `window.confirm()` بومی مرورگر وابسته بودند.
5. **عناوین ثابت انگلیسی تب مرورگر:** تمام ۱۹ صفحه از `export const metadata` استاتیک انگلیسی استفاده می‌کردند (مثلاً `Members & RBAC | Cadence` حتی در حالت فارسی).
6. **سیستم ایمیل ناقص:** سرویس ایمیل قبلی فقط قالب انگلیسی دعوت‌نامه داشت و فاقد پشتیبانی از رویدادهای تسک، تأیید/رد، تغییر نقش، امنیت رمز عبور، Idempotency، لاگ تحویل و انتخاب زبان بر اساس ترجیح **گیرنده** بود.
7. **وابستگی‌های استفاده نشده:** ۱۵ پکیج نصب‌شده بدون مصرف واقعی در کد (`socket.io`, `@tanstack/react-query`, `zustand`, ۹ پکیج `@radix-ui/*` بلااستفاده و...) وجود داشت.
8. **ریسک امنیتی در `.env.example`:** یک مقدار واقعی `RESEND_API_KEY` به‌صورت کامیت‌نشده وارد `.env.example` شده بود که بلافاصله به Placeholder امن تغییر داده شد.

---

## ۳. تغییرات و اصلاحات انجام‌شده
- **پایدارسازی Build و Start:** افزودن `scripts/clean-next.mjs` در `prebuild` و `scripts/verify-prod-build.mjs` در `prestart` برای تضمین سلامت `.next/routes-manifest.json` بدون هیچ‌گونه دستکاری دستی فایل‌های `.next`.
- **معماری Redux Toolkit + RTK Query:** پیاده‌سازی `makeStore()` ایزوله (سازگار با App Router)، اسلایس‌های `user`، `workspace` و `ui`، و API متمرکز `cadenceApi` با Optimistic UI و Rollback خودکار.
- **به‌روزرسانی آنی رابط کاربری:** خواندن زنده پروفایل از `UserModel` در سرور + همگام‌سازی فوری در Sidebar، Dashboard Greeting، Settings، Members، Approvals و Inbox بدون نیاز به Refresh دستی مرورگر.
- **پاکسازی UI دعوت‌نامه:** حذف کامل متن فنی `RESEND_API_KEY`/`.env.local` از رابط کاربری و فایل‌های ترجمه با حفظ کامل لینک دعوت، دکمه کپی، زمان انقضا و مدیریت دعوت‌ها.
- **بومی‌سازی ۱۰۰٪ و اعلان متمرکز:** ایجاد `src/lib/notifications/use-notify.ts`، جایگزینی تمام `window.confirm()` با `ConfirmDialog` دوزبانه و هم‌ترازی کامل کلیدهای `messages/en.json` و `messages/fa.json` با تست خودکار.
- **سیستم کامل ایمیل دوزبانه بر اساس زبان گیرنده:** پیاده‌سازی ۹ رویداد ایمیلی با قالب‌های مجزای EN (`LTR`) و FA (`RTL`)، مدل `EmailLogModel`، Idempotency و Retry.
- **عناوین پویا و SEO:** تبدیل تمامی صفحات به `generateMetadata()` دوزبانه با سیاست سخت‌گیرانه `noindex, nofollow` روی صفحات خصوصی.
- **پاکسازی وابستگی‌ها:** حذف ۱۵ پکیج تأییدشده بلااستفاده (۴۵ پکیج از `node_modules`) و حفظ ساختار تمیز `@/*`.

---

## ۴. وضعیت آزمون‌ها و کارهای باقیمانده
- **TypeScript (`npm run typecheck`):** ۰ خطا.
- **ESLint (`npm run lint`):** ۰ خطا و ۰ هشدار.
- **Vitest (`npm run test`):** ۳۵ از ۳۵ تست (۶ فایل) موفق.
- **Production Build & Live Start (`npm run build` + `npm run start`):** موفق و تست‌شده روی مسیرهای عمومی، خصوصی، Auth، دعوت‌نامه و Cross-Tenant.
- **اقدامات باقیمانده سمت شما (زیرساخت خارجی):**
  1. قرار دادن کلید معتبر `RESEND_API_KEY` (و در صورت ارسال به ایمیل‌های دلخواه، دامنه تأییدشده در `EMAIL_FROM`) در فایل `.env.local` (و تعویض/Rotate کردن کلیدی که قبلاً در `.env.example` قرار گرفته بود).
  2. در صورت نیاز به ورود با Google/GitHub، وارد کردن کلیدهای OAuth در `.env.local`.
  3. تنظیم متغیرهای محیطی Production (`AUTH_URL`, `AUTH_SECRET`, `MONGODB_URI`) در پلتفرم دیپلوی (مانند Vercel).
