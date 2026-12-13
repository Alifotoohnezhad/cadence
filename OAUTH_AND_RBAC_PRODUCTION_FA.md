# راهنمای راه‌اندازی OAuth، امنیت RBAC و آمادگی Production در Cadence

این مستند شامل تنظیمات دقیق محیط Local و Production برای ورود با Google و GitHub، ماتریس نهایی سطوح دسترسی (RBAC)، سیاست حفظ حریم خصوصی داده‌ها و چک‌لیست استقرار ایمن است.

---

## ۱. پیکربندی Google OAuth و GitHub OAuth

پروژه از **Auth.js v5 (`next-auth`)** با پشتیبانی رسمی از `checks: ["pkce", "state"]`، مدیریت ایمیل‌های خصوصی GitHub (از طریق اسکوپ `user:email` و واکشی `/user/emails`) و محافظت ضد Account Takeover (الزام `emailVerified === true` پیش از اتصال حساب) استفاده می‌کند.

### الف) متغیرهای محیطی لوکال (`.env.local`)
> **هشدار امنیتی:** هرگز فایل `.env.local` یا کلیدهای واقعی را در Git کامیت نکنید.

```env
NODE_ENV=development
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_DEFAULT_LOCALE=en

MONGODB_URI=mongodb://127.0.0.1:27017/cadence

# با دستور `npx auth secret` تولید کنید (حداقل ۳۲ کاراکتر)
AUTH_SECRET=replace-with-strong-32-char-secret
AUTH_URL=http://localhost:3000
AUTH_TRUST_HOST=true

AUTH_GOOGLE_ID=
AUTH_GOOGLE_SECRET=

AUTH_GITHUB_ID=
AUTH_GITHUB_SECRET=

RESEND_API_KEY=
EMAIL_FROM=Cadence <onboarding@resend.dev>
```

**آدرس‌های Callback برای محیط Local:**
- **Google Cloud Console → Authorized Redirect URI:**
  `http://localhost:3000/api/auth/callback/google`
- **GitHub Developer Settings → OAuth Apps → Authorization Callback URL:**
  `http://localhost:3000/api/auth/callback/github`

### ب) متغیرهای محیطی Production
در محیط Production از دامین HTTPS واقعی استفاده کنید و `AUTH_TRUST_HOST` را فقط در صورت قرارگیری پشت Reverse Proxy معتبر (مثل Vercel یا Nginx) روی `true` بگذارید:

```env
NODE_ENV=production
NEXT_PUBLIC_APP_URL=https://your-domain.com
AUTH_URL=https://your-domain.com
AUTH_TRUST_HOST=true
AUTH_SECRET=<strong-random-64-char-secret>
MONGODB_URI=<mongodb-atlas-production-uri>

AUTH_GOOGLE_ID=<production-google-client-id>
AUTH_GOOGLE_SECRET=<production-google-client-secret>
AUTH_GITHUB_ID=<production-github-client-id>
AUTH_GITHUB_SECRET=<production-github-client-secret>

RESEND_API_KEY=<production-resend-api-key>
EMAIL_FROM=Cadence <noreply@your-domain.com>
```

**آدرس‌های Callback برای محیط Production:**
- **Google:** `https://your-domain.com/api/auth/callback/google`
- **GitHub:** `https://your-domain.com/api/auth/callback/github`

### ج) بررسی وضعیت بدون افشای اسرار
- اندپوینت `GET /api/health` وضعیت اتصال دیتابیس و وضعیت پیکربندی (`configured` / `partial` / `unconfigured`) برای OAuth و ایمیل را بدون افشای هیچ کلید محرمانه‌ای گزارش می‌دهد.
- اندپوینت `GET /api/auth/providers-status` وضعیت فعال بودن Google و GitHub را در دسترس صفحات ورود و تنظیمات قرار می‌دهد.

---

## ۲. ماتریس نهایی سطوح دسترسی (RBAC — Single Source of Truth)

تمام مجوزها به‌صورت متمرکز در `src/lib/permissions/rbac.ts` تعریف شده و به‌طور هم‌زمان در Server Components، Route Handlers، کوئری‌های MongoDB، سایدبار و Command Menu اعمال می‌شوند.

| قابلیت / مسیر | Owner | Admin | Manager (سرپرست) | Member (کارمند) | Guest (مهمان) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| نمای کلی داشبورد (Dashboard) | کامل | کامل | مدیریتی | شخصی (بدون صف تأیید و لاگ) | فقط‌خواندنی |
| پروژه‌ها و برد کانبان | کامل | کامل | ایجاد/تخصیص تسک | کار روی تسک | فقط‌خواندنی + کامنت |
| صف تأیید نهایی مدیر (`/approvals` و API) | ✅ | ✅ | ✅ | ❌ مسدود (403) | ❌ مسدود (403) |
| تأیید یا رد تسک (`/approval`) | ✅ | ✅ | ✅ | ❌ مسدود (403) | ❌ مسدود (403) |
| تحلیل‌ها و حجم کار تیم (`/analytics`) | ✅ | ✅ | ✅ | ❌ مسدود (403) | ❌ مسدود (403) |
| خروجی Excel و CSV (`/export`) | ✅ | ✅ | ✅ (بدون ایمیل اعضا) | ❌ مسدود (403) | ❌ مسدود (403) |
| مشاهده اعضای تیم (`/members`) | ✅ (با ایمیل) | ✅ (با ایمیل) | ✅ (بدون ایمیل خصوصی) | ✅ (بدون ایمیل خصوصی) | ❌ مسدود (403) |
| دعوت عضو و تغییر نقش | ✅ | ✅ (غیر از Admin/Owner) | ❌ | ❌ | ❌ |
| تنظیمات فضای کاری | ✅ (شامل آرشیو) | ✅ (به‌جز آرشیو) | ❌ | ❌ | ❌ |
| گزارش کامل ممیزی (`/audit-logs`) | ✅ | ❌ | ❌ | ❌ | ❌ |

> **تبصره مهم:** نقش `member` می‌تواند از طریق `customPermissions` (`canCreateAndAssignTasks`، `canApproveTasks`، `canCreateProjects`) دسترسی مشخصی از سمت مالک/ادمین دریافت کند؛ اما نقش `guest` تحت هیچ شرایطی مجوزهای ارتقایافته دریافت نمی‌کند.

---

## ۳. سیاست حفظ حریم خصوصی فیلدها و ایزوله‌سازی چندسازمانی

1. **صف تأیید مدیر:** کارمندان تنها تسک‌های `pending_approval` مربوط به خودشان (به‌عنوان مسئول، گزارش‌دهنده یا ارسال‌کننده) را روی برد می‌بینند و هرگز به صف تأیید سایر کارمندان یا دلایل رد مدیریتی آن‌ها دسترسی ندارند.
2. **ایمیل‌های خصوصی اعضا:** فیلد `email` سایر هم‌تیمی‌ها در پاسخ APIها و Server Componentها برای نقش‌های فاقد `member:view_emails` حذف (redact) می‌شود.
3. **اعلان‌های مدیریتی:** اعلان‌های نوع `task_submitted_for_approval` در Inbox و شمارنده نوتیفیکیشن برای کاربرانی که مجوز `approvals:view_queue` ندارند فیلتر می‌شوند.
4. **ایزوله‌سازی Multi-Tenant:** تمام کوئری‌های MongoDB بر اساس `workspaceId` تأییدشده از عضویت واقعی کاربر اجرا می‌شوند و هرگز به ID ارسالی فرانت‌اند اعتماد نمی‌شود.
