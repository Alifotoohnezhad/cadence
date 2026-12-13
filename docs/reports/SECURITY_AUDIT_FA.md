# ممیزی جامع امنیت، RBAC و پایگاه داده (`SECURITY_AUDIT_FA.md`)

## ۱. خلاصه وضعیت امنیتی
کل لایه‌های API، احراز هویت، سطوح دسترسی (`RBAC`)، ایزوله‌سازی چندسازمانی (`Multi-Tenant Isolation`)، کوکی‌ها، هدرهای امنیتی HTTP و مدل‌های MongoDB در پروژه Cadence بررسی و سخت‌سازی شدند.

---

## ۲. یافته‌های ممیزی و اقدامات اصلاحی انجام‌شده

### الف) پاکسازی کلید افشاشده در `.env.example` (بحرانی)
- **مشکل:** در بررسی اولیه مشخص شد یک کلید واقعی `RESEND_API_KEY` به‌صورت کامیت‌نشده درون `.env.example` قرار گرفته بود.
- **اصلاح:** مقدار یادشده بلافاصله با Placeholder امن (`re_replace_with_your_resend_api_key`) جایگزین شد تا هرگز وارد تاریخچه Git نشود.
- **توصیه فوری:** کلید واقعی خود را فقط در `.env.local` قرار دهید و برای اطمینان کامل، کلید قبلی را در پنل Resend باطل (Revoke) و کلید جدید بسازید.

### ب) جلوگیری از ارتقای دسترسی خودکار (Self-Privilege Escalation)
- **اصلاح در `src/app/api/workspaces/[workspaceId]/members/[membershipId]/route.ts`:** کاربر (حتی Admin) دیگر نمی‌تواند از طریق درخواست مستقیم `PATCH` نقش یا دسترسی‌های سفارشی عضویت **خودش** را تغییر دهد (`403 FORBIDDEN`).
- همچنین تغییر یا حذف نقش `owner` و حذف آخرین `owner` فضای کاری و تغییر نقش `admin` توسط `admin` دیگر در سمت سرور مسدود است.

### ج) حذف Race Condition در پذیرش دعوت‌نامه یک‌بارمصرف
- **اصلاح در `src/app/api/invitations/[token]/accept/route.ts`:** پذیرش دعوت‌نامه از الگوی دو مرحله‌ای به `findOneAndUpdate` اتمیک با شرط `acceptedAt: null, revokedAt: null, expiresAt: { $gt: new Date() }` تبدیل شد تا دو درخواست هم‌زمان نتوانند یک توکن یک‌بارمصرف را دوبار مصرف کنند.
- توکن دعوت‌نامه به‌صورت خام در دیتابیس ذخیره نمی‌شود؛ فقط هش `SHA-256` آن نگهداری شده و تطابق ایمیل حساب لاگین‌شده با ایمیل دعوت‌شده در سرور بررسی می‌شود.

### د) ایزوله‌سازی چندسازمانی (Multi-Tenant Isolation)
- در ممیزی خودکار روی تمام ۱۴ مسیر زیر `/api/workspaces/[workspaceId]/*`:
  - **۱۰۰٪ مسیرها** ابتدا `requireAuthenticatedUser(request)` و سپس `requireWorkspaceAccess(workspaceId, user.id)` را اجرا می‌کنند.
  - تمامی کوئری‌های پروژه‌ها، تسک‌ها، کامنت‌ها، اعضا، دعوت‌نامه‌ها، اعلان‌ها و Audit Logها به‌صورت اجباری با `workspaceId: access.workspaceId` فیلتر می‌شوند.
  - **آزمون زنده Production:** درخواست احرازشده با شناسه فضای کاری نامعتبر (`/api/workspaces/000000000000000000000000/tasks`) پاسخ `404` دریافت کرد و دسترسی کراس‌تنت به‌طور کامل مسدود است.

### هـ) کنترل دسترسی سمت سرور (Server-Side RBAC)
- نقش‌ها هرگز از کلاینت (بدنه درخواست یا Redux) پذیرفته نمی‌شوند؛ در هر درخواست، نقش واقعی و `customPermissions` از کلکسیون `Membership` در MongoDB خوانده می‌شود.
- انتقال تسک به ستون `done` در پروژه‌هایی با `requireManagerApproval: true` صرفاً برای Owner/Admin/Manager یا اعضای دارای مجوز `canApproveTasks` مجاز است (`assertCanTransitionTaskStatus`).

### و) جلوگیری از XSS، Open Redirect و افشای خطا
- تمامی فیلدهای ورودی کاربر در قالب‌های ایمیل HTML (`src/lib/email/email.templates.ts`) با `escapeHtml()` ایمن‌سازی می‌شوند (تست‌شده با تست خودکار XSS).
- Callback `redirect` در Auth.js (`src/lib/auth/config.ts`) تنها مسیرهای نسبی داخلی یا همان Origin را می‌پذیرد و Open Redirect به دامنه‌های خارجی را مسدود می‌کند.
- `handleApiError` در `src/lib/api/response.ts` هرگز Stack Trace، رشته اتصال MongoDB یا پیام‌های خطای داخلی سرور را به مرورگر ارسال نمی‌کند.

### ز) هدرهای امنیتی HTTP و Rate Limiting
- هدرهای OWASP در `next.config.ts` و `src/middleware.ts`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(), microphone=(), geolocation=()`
  - `poweredByHeader: false`
- محدودیت نرخ درخواست (`assertRateLimit`) روی ثبت‌نام (`/api/auth/register`) و فراموشی رمز عبور (`/api/auth/forgot-password`) فعال است.

### ح) ممیزی ایندکس‌های MongoDB
- تمامی ۱۱ مدل MongoDB دارای ایندکس‌های هدفمند هستند. در این مرحله یک ایندکس ترکیبی جدید روی `InvitationModel` (`{ workspaceId: 1, acceptedAt: 1, revokedAt: 1, expiresAt: 1 }`) و یک ایندکس TTL ۹۰ روزه + ایندکس یکتای `idempotencyKey` روی `EmailLogModel` اضافه شد.

---

## ۳. موارد توصیه‌شده برای مقیاس بزرگ‌تر (آینده)
- در محیط Production با چندین اینستنس سرور (Serverless/Multi-Node)، جایگزینی `rate-limit.ts` حافظه‌محور با Redis (مثل Upstash Redis) توصیه می‌شود.
- افزودن هدر `Content-Security-Policy` (CSP) متناسب با دامنه نهایی Production پس از استقرار.
