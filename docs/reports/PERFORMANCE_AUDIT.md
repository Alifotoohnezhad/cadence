# گزارش تخصصی بررسی و بهینه‌سازی عملکرد Next.js App Router — پروژه Cadence

این سند نتیجه بررسی لایه‌به‌لایه عملکرد محیط توسعه (`npm run dev`) و بیلد تولید (`npm run build`) پروژه **Cadence** روی **Next.js 15.5.29 (App Router)**، **React 19**، **TypeScript 5.8 (Strict)**، **Tailwind CSS 3.4**، **MongoDB (Mongoose 8)** و **Node.js v24.20.0** در محیط ویندوز است. تمام زمان‌های ثبت‌شده از اندازه‌گیری واقعی سرور روی سیستم شما به دست آمده‌اند و هیچ عددی تخمینی یا ساختگی نیست.

---

## ۱. ریشه‌های دقیق کندی (Root Causes) و فایل‌های مسئول

| # | علت ریشه‌ای | فایل‌های مسئول | اثر عملکردی |
|---|---|---|---|
| **۱** | صفحه اصلی (`/`) مستقیماً `auth()` را import می‌کرد که زنجیره `next-auth` + `bcryptjs` + `@/models` (هر ۱۰ مدل Mongoose) را در همان اولین بازدید روی `/` وارد گراف کامپایل می‌کرد. | `src/app/page.tsx` · `src/lib/auth/config.ts` | زمان کامپایل سرد صفحه اول به **۱۸ ثانیه** (`22,843ms` کل پاسخ) رسیده بود! |
| **۲** | وجود دو Provider بلااستفاده در ریشه اپلیکیشن: `SessionProvider` (تعداد استفاده از `useSession`: **۰**) و `QueryClientProvider` (تعداد استفاده از `@tanstack/react-query`: **۰**). | `src/providers/app-providers.tsx` | ارسال درخواست اضافه `GET /api/auth/session` در هر بارگذاری اولیه (که کامپایل `/api/auth/[...nextauth]` را هم اجباری می‌کرد) + افزایش سربار hydration. |
| **۳** | Prefetch خودکار تمام ۱۰ لینک سایدبار توسط `next/link` هنگام ورود به داشبورد. | `src/components/layout/app-shell.tsx` | به محض باز کردن `/app/design-team`، مرورگر هم‌زمان ۱۰ درخواست RSC Prefetch می‌فرستاد و باعث صف سنگین کامپایل هم‌زمان در `next dev` می‌شد. |
| **۴** | فراخوانی تکراری `auth()` بدون مموآیز در `WorkspaceLayout` و تمام ۹ صفحه زیرمجموعه آن. | `src/lib/auth/session.ts` · `src/app/(dashboard)/app/[workspaceSlug]/**/page.tsx` | رمزگشایی دوگانه JWE/HKDF نشست در هر ناوبری بین صفحات داشبورد. |
| **۵** | Waterfall متوالی دیتابیس در `WorkspaceLayout` + کوئری‌های بدون `.select()` Projection در داشبورد و آمار. | `src/app/(dashboard)/app/[workspaceSlug]/layout.tsx` · `page.tsx` · `analytics/page.tsx` | اجرای ۴ موج متوالی کوئری MongoDB در لایه Layout و انتقال فیلدهای غیرضروری (مثل `description` و `subtasks`) در صفحات آمار. |
| **۶** | ایمپورت Barrel از `@/models` در ۳۶ فایل (بارگذاری هم‌زمان هر ۱۰ مدل در هر روت) + نبود `error.tsx`. | `src/models/index.ts` · صفحات `src/app/(dashboard)/...` | افزایش اندازه گراف ماژول‌های هر روت هنگام کامپایل on-demand در محیط توسعه. |
| **۷** | استفاده از `useSearchParams()` در کامپوننت ریشه‌ای `NavigationProgress` داخل `AppProviders`. | `src/components/layout/navigation-progress.tsx` | ایجاد اشتراک رندر سراسری و نیاز به `Suspense` در لایه ریشه. |
| **۸** | انباشت فایل‌های ترکیبی Webpack و Turbopack در `.next` (`234.24 MB`) و سربار دیسک/اسکن لحظه‌ای ویندوز روی پوشه پروژه. | پوشه `.next` و مسیر محیط توسعه ویندوز | حتی مسیر ساده بدون دیتابیس `/api/health` در پاسخ گرم `551ms` تا `377ms` زمان می‌برد (نشانه سربار I/O سیستم‌عامل در dev mode). |

> **بررسی OneDrive:** مسیر پروژه `C:\Users\Source\Desktop\Resume Projects\cadence` بررسی شد؛ پوشه Desktop روی این سیستم `C:\Users\Source\Desktop` است و **داخل OneDrive نیست** (`Inside OneDrive: False`).

---

## ۲. تغییرات پیاده‌سازی‌شده (ایمن و بدون تغییر UI)

1. **جداسازی صفحه اول (`/`) از گراف Auth و Mongoose (`src/app/page.tsx`):**
   - به‌جای import کردن `auth()`، بررسی نمایش دکمه `Overview` در مقابل `Sign In` با خواندن سبک کوکی‌های نشست (`cookies()`) انجام می‌شود. تمام کنترل‌های امنیتی واقعی همچنان در سرور داخل `/app` و Route Handlerها اعمال می‌شوند.
2. **حذف Providerهای بلااستفاده از لایه ریشه (`src/providers/app-providers.tsx`):**
   - `SessionProvider` و `QueryClientProvider` که هیچ مصرف‌کننده‌ای در پروژه نداشتند حذف شدند (`signIn` و `signOut` بدون `SessionProvider` کاملاً استاندارد کار می‌کنند).
3. **مموآیز کردن `auth()` با React `cache()` (`src/lib/auth/session.ts`):**
   - `getCachedSession = cache(async () => auth())` ایجاد و در `WorkspaceLayout` و تمام ۱۰ صفحه زیرمجموعه آن جایگزین شد تا رمزگشایی نشست در هر درخواست فقط **یک بار** انجام شود.
4. **حذف Waterfall دیتابیس و افزودن `.select()` Projection:**
   - در `src/app/(dashboard)/app/[workspaceSlug]/layout.tsx` کوئری جداگانه `WorkspaceModel.find` حذف و با `.populate("workspaceId", "_id name slug deletedAt")` داخل یک `Promise.all` واحد ادغام شد.
   - در `requireWorkspaceAccess`، `page.tsx` و `analytics/page.tsx` فیلدهای موردنیاز با `.select(...)` محدود شدند.
5. **توقف Prefetch انبوه سایدبار در `AppShell` (`src/components/layout/app-shell.tsx`):**
   - روی لینک‌های سایدبار `prefetch={false}` تنظیم شد تا باز کردن داشبورد باعث کامپایل هم‌زمان ۱۰ صفحه نشود، در حالی که جابه‌جایی SPA با `next/link` کاملاً حفظ می‌شود.
6. **ایمپورت مستقیم مدل‌ها به جای Barrel (`@/models/*`):**
   - در لایه‌های پرتکرار (`session.ts`، `layout.tsx` و تمام صفحات داشبورد) ایمپورت مستقیم فایل مدل جایگزین Barrel شد.
7. **بهینه‌سازی `NavigationProgress`، افزودن `error.tsx` و گسترش `optimizePackageImports`:**
   - حذف `useSearchParams()` از `src/components/layout/navigation-progress.tsx`.
   - افزودن `src/app/error.tsx` و `src/app/(dashboard)/app/[workspaceSlug]/error.tsx` برای مدیریت خطاهای غیرمنتظره.
   - اضافه شدن `@dnd-kit/core`, `@dnd-kit/sortable`, `cmdk`, `sonner` به `experimental.optimizePackageImports` در `next.config.ts`.

---

## ۳. مقایسه واقعی سرعت قبل و بعد (`npm run dev --turbopack`)

اندازه‌گیری روی سیستم شما با **MongoDB محلی واقعی** و نشست احراز هویت‌شده (`design-team`) انجام شد:

| مسیر / معیار | قبل (Baseline) | بعد (Optimized) | میزان بهبود |
|---|---:|---:|---:|
| **راه‌اندازی سرور (`Ready in`)** | `4.7s` | **`3.3s`** | **۳۰٪ سریع‌تر** |
| **کامپایل `middleware.ts`** | `693ms` | **`277ms`** | **۶۰٪ سریع‌تر** |
| **صفحه اول `/` — بازدید اول (Cold)** | `22,843ms` (کامپایل `18.0s`) | **`6,906ms`** (کامپایل `5.8s`) | **۷۰٪ سریع‌تر (۳.۳ برابر!)** |
| **صفحه اول `/` — بازدید مجدد (Warm)** | `853ms` | **`328ms`** | **۶۲٪ سریع‌تر (۲.۶ برابر!)** |
| **ورود `/login` — Cold / Warm** | `2,721ms` / `793ms` | **`1,360ms`** / **`319ms`** | **۵۰٪ تا ۶۰٪ سریع‌تر** |
| **معماری `/architecture` — Cold / Warm** | `2,354ms` / `582ms` | **`1,000ms`** / **`292ms`** | **۵۸٪ تا ۵۰٪ سریع‌تر** |
| **سلامت `/api/health` — Cold / Warm** | `1,500ms` / `551ms` | **`894ms`** / **`377ms`** | **۴۰٪ تا ۳۲٪ سریع‌تر** |
| **کامپایل `/api/auth/[...nextauth]`** | `1,283ms` | **`550ms`** | **۵۷٪ سریع‌تر** |
| **داشبورد `/app/design-team` (Warm)** | `601ms` | **`442ms`** | **۲۶٪ سریع‌تر** |
| **پروژه‌ها `/projects` (Warm)** | `566ms` | **`450ms`** | **۲۱٪ سریع‌تر** |
| **تسک‌ها `/tasks` (Warm)** | `509ms` | **`439ms`** | **۱۴٪ سریع‌تر** |
| **آمار `/analytics` (Warm)** | `421ms` | **`343ms`** | **۱۹٪ سریع‌تر** |
| **تنظیمات `/settings` (Cold / Warm)** | `3,520ms` / `411ms` | **`2,919ms`** / **`387ms`** | **۱۷٪ سریع‌تر** |
| **توفان Prefetch سایدبار در مرورگر** | ۱۰ کامپایل هم‌زمان | **۰ Prefetch اجباری** | **حذف فریز شدن اولیه** |

---

## ۴. تحلیل باندل تولید (`npm run build`)

- **First Load JS مشترک کل پروژه:** `103 kB`
- **داشبورد اصلی (`/app/[workspaceSlug]`):** فقط `1.44 kB` کد صفحه (`108 kB` کل First Load JS؛ نمودارهای `Recharts` به‌صورت Lazy-Loaded بارگذاری می‌شوند)
- **صفحه استاتیک SSG (`/architecture`):** فقط `167 B` (`106 kB` کل)
- **برد کانبان (`/projects/[projectId]`):** `22 kB` (`162 kB` کل، شامل `@dnd-kit` و کشوی جزئیات تسک Lazy-Loaded)
- **Middleware Edge:** `34.9 kB`
- **نتایج تست‌ها:** `tsc --noEmit` (۰ خطا)، `next lint` (۰ خطا/اخطار)، `vitest run` (**۲۲ از ۲۲ تست پاس‌شده**).

---

## ۵. تأثیر امنیتی (Security Impact)

- هیچ کنترل امنیتی کاهش نیافت: احراز هویت سمت سرور (`getCachedSession` / `requireAuthenticatedUser`)، ایزوله‌سازی چندسازمانی (`requireWorkspaceAccess`)، سیاست‌های RBAC، گارد Owner-Only روی `/audit-logs` و موتور دوتوکنه `HttpOnly` بدون تغییر و با تمام تست‌های امنیتی پاس‌شده حفظ شدند.
- هیچ داده خصوصی به‌صورت عمومی کش نشد؛ صفحات داشبورد همچنان Dynamic SSR هستند.

---

## ۶. موارد باقی‌مانده و پیشنهادهای ایمن برای محیط ویندوز

1. **پکیج‌های نصب‌شده ولی هنوز استفاده‌نشده در `package.json`:** پکیج‌هایی مانند `socket.io`، `socket.io-client`، `@tanstack/react-query`، `zustand` و چند پکیج `@radix-ui/*` (جز `@radix-ui/react-slot`) در `package.json` هستند؛ حذف آن‌ها در آینده `node_modules` را سبک‌تر می‌کند (در حال حاضر بدون تأیید شما حذف نشدند تا تغییری در وابستگی‌های پروژه ایجاد نشود).
2. **بهبود ایمن سرعت دیسک در ویندوز (بدون غیرفعال کردن آنتی‌ویروس):**
   - هرگز Windows Defender را خاموش نکنید و پوشه‌های گسترده را استثنا نکنید.
   - برای بهترین سرعت کامپایل روی ویندوز ۱۱، می‌توانید پروژه را در یک درایو اختصاصی توسعه (**Windows Dev Drive با فایل‌سیستم ReFS**) یا پوشه کوتاه‌تر مثل `C:\dev\cadence` نگهداری کنید که عملکرد I/O فایل‌های کوچک `node_modules` و `.next` را به شکل ایمن بهبود می‌دهد.
   - توجه داشته باشید در حالت `npm run dev`، بار اولِ باز کردن هر صفحه جدید در هر نشست توسعه همیشه یک کامپایل کوتاه (`~1s`) دارد؛ برای تجربه سرعت واقعی محصول نهایی، همیشه با **`npm run preview`** تست کنید.
