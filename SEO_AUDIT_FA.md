# ممیزی سئو و عناوین پویا (`SEO_AUDIT_FA.md`)

## ۱. مشکل پیشین و هدف اصلاحات
پیش از این مرحله، تمامی ۱۹ صفحه و Layout از `export const metadata` ثابت و انگلیسی استفاده می‌کردند؛ بنابراین حتی در زبان فارسی، عنوان تب مرورگر به‌صورت `Members & RBAC | Cadence` نمایش داده می‌شد. همچنین لازم بود جداسازی کاملی میان صفحات عمومی قابل ایندکس و صفحات خصوصی SaaS اعمال شود.

---

## ۲. معماری جدید متادیتای پویا (`src/lib/seo/metadata.ts`)
یک ماژول متمرکز و تایپ‌شده برای تولید متادیتا ساخته شد:
- **`buildPublicMetadata()`:** تولید عنوان بومی، `description` بومی، `alternates.canonical`، متادیتای `OpenGraph` (با `locale: fa_IR` یا `en_US`)، `Twitter Card` و `robots: { index: true, follow: true }` برای صفحات عمومی.
- **`buildPrivateMetadata()`:** تولید عنوان بومی بر اساس زبان فعال کاربر (از `messages/{locale}.json` کلید `meta.*`) همراه با `robots: { index: false, follow: false }` برای تمامی صفحات خصوصی.
- قالب عنوان ریشه در `src/app/layout.tsx` (`generateMetadata`): `template: "%s | Cadence"`.

---

## ۳. جدول سیاست ایندکس و عناوین دوزبانه (تست‌شده در Production)
| مسیر | سیاست Robots | عنوان انگلیسی (`en`) | عنوان فارسی (`fa`) |
| --- | --- | --- | --- |
| `/` | `index, follow` + Canonical + JSON-LD | `Cadence — Multi-Tenant Project Management & Team Collaboration SaaS` | `Cadence — پلتفرم چندسازمانی مدیریت پروژه و همکاری تیمی` |
| `/architecture` (SSG) | `index, follow` + Canonical + TechArticle JSON-LD | `System Architecture & Rendering Strategy \| Cadence` | `System Architecture & Rendering Strategy \| Cadence` (استاتیک SSG) |
| `/login` | `index, follow` + Canonical | `Sign In \| Cadence` | `ورود به حساب \| Cadence` |
| `/register` | `index, follow` + Canonical | `Create Account \| Cadence` | `ایجاد حساب کاربری \| Cadence` |
| `/forgot-password` | **`noindex, nofollow`** | `Reset Password \| Cadence` | `بازیابی رمز عبور \| Cadence` |
| `/onboarding` | **`noindex, nofollow`** | `Workspace Onboarding \| Cadence` | `راه‌اندازی فضای کاری \| Cadence` |
| `/invite/[token]` | **`noindex, nofollow`** | `Team Invitation \| Cadence` | `دعوت‌نامه تیمی \| Cadence` |
| `/app/[workspaceSlug]` | **`noindex, nofollow`** | `Workspace Overview \| Cadence` | `نمای کلی فضای کاری \| Cadence` |
| `/app/[workspaceSlug]/projects` | **`noindex, nofollow`** | `Projects \| Cadence` | `پروژه‌ها \| Cadence` |
| `/app/[workspaceSlug]/projects/[projectId]` | **`noindex, nofollow`** (بررسی عضویت قبل از خواندن نام پروژه) | `{name} — Kanban Board \| Cadence` | `{name} — برد کانبان \| Cadence` |
| `/app/[workspaceSlug]/tasks` | **`noindex, nofollow`** | `My Tasks \| Cadence` | `تسک‌های من \| Cadence` |
| `/app/[workspaceSlug]/approvals` | **`noindex, nofollow`** | `Manager Approvals \| Cadence` | `صف تأیید مدیر \| Cadence` |
| `/app/[workspaceSlug]/calendar` | **`noindex, nofollow`** | `Calendar \| Cadence` | `تقویم شمسی و میلادی \| Cadence` |
| `/app/[workspaceSlug]/analytics` | **`noindex, nofollow`** | `Analytics & Workload \| Cadence` | `تحلیل و حجم کار تیم \| Cadence` |
| `/app/[workspaceSlug]/inbox` | **`noindex, nofollow`** | `Inbox \| Cadence` | `صندوق اعلان‌ها \| Cadence` |
| `/app/[workspaceSlug]/members` | **`noindex, nofollow`** | `Members & RBAC \| Cadence` | `اعضا و سطوح دسترسی \| Cadence` |
| `/app/[workspaceSlug]/audit-logs` | **`noindex, nofollow`** | `Audit Logs \| Cadence` | `گزارش فعالیت‌ها \| Cadence` |
| `/app/[workspaceSlug]/settings` | **`noindex, nofollow`** | `Settings \| Cadence` | `تنظیمات \| Cadence` |

---

## ۴. `robots.txt`، `sitemap.xml`، Favicon و حریم خصوصی
- **`src/app/robots.ts`:** اجازه خزش فقط برای `/`، `/architecture`، `/login`، `/register`، `/llms.txt` و مسدودسازی کامل `/api/`، `/app/`، `/onboarding`، `/invite/` و `/forgot-password`.
- **`src/app/sitemap.ts`:** تنها مسیرهای عمومی بالا را شامل می‌شود و هیچ‌گونه شناسه فضای کاری، پروژه یا دعوت‌نامه خصوصی در Sitemap افشا نمی‌شود.
- **Favicon:** آیکون برداری `src/app/icon.svg` در بیلد تولیدی به صورت استاتیک سرو می‌شود.
- **ایمنی متادیتای داینامیک پروژه:** در `projects/[projectId]/page.tsx` پیش از درج نام پروژه در `<title>`، احراز هویت و `requireWorkspaceAccess` بررسی می‌شود تا کاربران غیرمجاز نتوانند نام پروژه‌های یک فضای کاری دیگر را استخراج کنند.
