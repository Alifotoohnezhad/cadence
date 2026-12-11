# گزارش ممیزی و بهینه‌سازی عملکرد (`PERFORMANCE_AUDIT_FA.md`)

## ۱. پیکربندی محیط اجرا و باندلر
- **Next.js:** `15.5.29` (App Router)
- **React:** `19.3.1`
- **Node.js:** `v24.20.0` (Windows + VS Code)
- **Development Bundler:** Turbopack (`next dev --turbopack`) با انتقال امن تنظیم `next-intl` از `experimental.turbo` به `config.turbopack` در `next.config.ts` (حذف کامل هشدار deprecation).
- **Production Bundler:** Webpack بهینه‌سازی‌شده Next.js 15 با `optimizePackageImports` برای `lucide-react`، `recharts`، `date-fns`، `date-fns-jalali`، `@dnd-kit/core`، `cmdk` و `sonner`.

---

## ۲. علل اصلی کندی اولیه و بهینه‌سازی‌های اعمال‌شده

### الف) معماری App Router و کاهش کامپوننت‌های کلاینت
- حذف `SessionProvider` و `QueryClientProvider` بلااستفاده از ریشه پروژه (`src/providers/app-providers.tsx`) که قبلاً باعث ارسال درخواست اضافی `/api/auth/session` و افزایش حجم JS در صفحات عمومی می‌شد.
- جایگزینی مدیریت وضعیت پراکنده با `StoreProvider` سبک و بهینه (`src/store/provider.tsx`) که تنها زمانی که کاربر وارد Workspace شود اسلایس‌ها را Hydrate می‌کند.
- نگه داشتن صفحات داشبورد، پروژه‌ها، تسک‌ها و اعضا به‌صورت **Server Components** و ایزوله‌سازی تنها بخش‌های تعاملی (مانند `LiveGreeting`، `LazyOverviewCharts` و `LazyCommandMenu`) با `next/dynamic` (`ssr: false`).

### ب) حذف Waterfall کوئری‌های پایگاه داده
- در `src/app/(dashboard)/app/[workspaceSlug]/layout.tsx`، دریافت پروفایل زنده کاربر (`UserModel`)، عضویت‌ها با `.populate()`، تعداد تأییدیه‌های در انتظار و تعداد اعلان‌های خوانده‌نشده در یک `Promise.all` واحد اجرا می‌شوند (صفر کوئری متوالی اضافی).
- اعمال `.select()` روی تمامی کوئری‌های سنگین جهت جلوگیری از خواندن فیلدهای اضافی و استفاده از React `cache()` روی `getCachedSession` و `requireWorkspaceAccess` برای جلوگیری از تکرار کوئری بین Layout و Page.

### ج) بهینه‌سازی ناوبری و حذف `router.refresh()` های اضافی
- حذف `router.refresh()` های غیرضروری پس از اکشن‌های ویرایش پروفایل، ویرایش فضای کاری، تغییر نقش/حذف عضو، ساخت/حذف پروژه، جابه‌جایی کارت کانبان، تأیید/رد تسک و خواندن اعلان‌ها؛ اکنون این تغییرات به‌صورت آنی در Redux و state محلی همگام‌سازی می‌شوند و تنها درخواست API هدف اجرا می‌شود.
- تنظیم `prefetch={false}` روی لینک‌های Sidebar برای جلوگیری از کامپایل هم‌زمان ۱۰ مسیر در حالت Development.

### د) بهینه‌سازی ایمپورت‌ها و پاکسازی پکیج‌ها
- حذف ۱۵ پکیج بلااستفاده (`@tanstack/react-query`, `zustand`, `socket.io`, `socket.io-client`, ۹ پکیج `@radix-ui/*`, `@fontsource-variable/inter`, `@dnd-kit/sortable`) منجر به حذف ۴۵ پکیج از `node_modules` و سبک‌تر شدن وابستگی‌ها شد.

---

## ۳. نتایج اندازه‌گیری‌شده (Build و Runtime)
| شاخص | مقدار اندازه‌گیری‌شده |
| --- | --- |
| زمان `npm run build` (کامپایل بهینه پس از پاکسازی کامل `.next`) | **26.2 ثانیه** |
| حجم Shared First Load JS کل اپلیکیشن | **103 kB** |
| صفحه استاتیک SSG (`/architecture`) | **167 B** (کل بارگذاری: **106 kB**) |
| صفحه اصلی (`/`) | **4.65 kB** (کل بارگذاری: **152 kB**) |
| صفحه نمای کلی داشبورد (`/app/[workspaceSlug]`) | **1.65 kB** (کل بارگذاری: **126 kB**) |
| Middleware Edge Bundle | **34.9 kB** |
| زمان آماده‌سازی سرور Production (`next start`) | **1.88 ثانیه (1881ms)** |
| زمان کامپایل سرد صفحه اصلی در Dev (پس از جداسازی auth/DB) | کاهش از `18.0s` به `5.8s` |
| زمان بارگذاری گرم در Dev | کاهش از `853ms` به `328ms` |

---

## ۴. توصیه‌های محیط Windows
- پروژه در مسیر `C:\Users\Source\Desktop\Resume Projects\cadence` قرار دارد. اطمینان حاصل کنید که پوشه Desktop با **OneDrive** همگام‌سازی خودکار نشود؛ همگام‌سازی زنده پوشه‌های `.next` و `node_modules` توسط OneDrive یکی از شایع‌ترین عوامل کندی I/O دیسک در ویندوز است.
- هیچ نیازی به غیرفعال کردن آنتی‌ویروس ویندوز نیست؛ در صورت انتقال پروژه به مسیری خارج از پوشه‌های Sync (مثل `C:\dev\cadence`)، سرعت I/O در حالت Dev باز هم بهتر خواهد شد.
