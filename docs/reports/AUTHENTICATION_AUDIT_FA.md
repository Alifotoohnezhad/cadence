# ممیزی احراز هویت، نشست‌ها و امنیت Production (`AUTHENTICATION_AUDIT_FA.md`)

## ۱. نسخه و معماری احراز هویت
- **Auth.js (NextAuth v5):** نسخه نصب‌شده و تأییدشده `next-auth@5.0.0-beta.25`
- **معماری دولایه:**
  1. **Auth.js v5 (`src/lib/auth/config.ts`):** پشتیبانی از ۴ ارائه‌دهنده: `Google OAuth`، `GitHub OAuth`، `Credentials` (ایمیل + رمز عبور با `bcryptjs` ۱۲ راند) و `Demo Workspace`. استراتژی نشست `jwt` با عمر ۷ روز (`maxAge: 604800`).
  2. **موتور دوتوکنه HttpOnly BFF (`src/lib/auth/tokens.ts`, `src/lib/auth/token-session.service.ts`, `src/middleware.ts`):**
     - `Access Token`: توکن `HS256` کوتاه‌عمر (۱۵ دقیقه) در کوکی `HttpOnly` (`cadence_access_token`) که در لبه `middleware.ts` به‌صورت خودکار به هدر `Authorization: Bearer <token>` تبدیل می‌شود (بدون هیچ‌گونه ذخیره در `localStorage`).
     - `Refresh Token`: توکن ۲۵۶ بیتی تصادفی ۷ روزه در کوکی `HttpOnly` محدود به مسیر `/api/auth` (`cadence_refresh_token`) که تنها هش `SHA-256` آن در کلکسیون `RefreshSession` ذخیره شده و در هر بار تمدید، چرخش (Rotation) می‌یابد. در صورت تشخیص Replay، کل خانواده نشست (Token Family) فوراً باطل می‌شود.

---

## ۲. بررسی مشکل قبلی `UntrustedHost` و سیاست جداسازی Local / Production
### علت خطای قبلی:
در اجرای محلی `npm run start` (`NODE_ENV=production`)، Auth.js v5 به دلیل محافظت در برابر Host Header Injection به‌طور پیش‌فرض هدر `Host: localhost:3000` را نمی‌پذیرفت و خطای `UntrustedHost` می‌داد؛ افزودن `AUTH_TRUST_HOST=true` در `.env.local` این مشکل را حل کرد.

### پیکربندی نهایی در `src/lib/auth/config.ts`:
```ts
const isProduction = process.env.NODE_ENV === "production";
const isLocalHttp =
  (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("http://localhost") ||
  (process.env.AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "").startsWith("http://127.0.0.1");

trustHost: process.env.AUTH_TRUST_HOST === "true" || !isProduction
```
- **در محیط محلی (`npm run dev` یا `npm run start` با `AUTH_TRUST_HOST=true`):** ورود، خروج، CSRF و OAuth روی `http://localhost:3000` بدون خطای `UntrustedHost` کار می‌کنند.
- **در محیط Production واقعی:** هرگز هدرهای دلخواه `Host` به‌طور خودکار پذیرفته نمی‌شوند؛ باید `AUTH_URL=https://your-domain.com` تنظیم شده و `AUTH_TRUST_HOST` تنها زمانی `true` شود که اپلیکیشن پشت یک Reverse Proxy مطمئن (مانند Vercel یا Nginx با هدر `X-Forwarded-Host` کنترل‌شده) اجرا می‌شود.

---

## ۳. ممیزی ویژگی‌های امنیتی کوکی‌ها
تمامی کوکی‌های احراز هویت (در `src/lib/auth/config.ts` و `src/lib/auth/tokens.ts` با تابع `shouldUseSecureCookies()`):
- **`HttpOnly: true`** — جاوااسکریپت مرورگر به هیچ توکنی دسترسی ندارد (محافظت در برابر XSS).
- **`SameSite: "lax"`** — محافظت در برابر CSRF ضمن سازگاری با بازگشت OAuth.
- **`Secure: true` در Production HTTPS** (و `false` صرفاً در محیط محلی `http://localhost` / `http://127.0.0.1` تا تست محلی `npm run start` دچار افت کوکی نشود).
- **مسیر Refresh Cookie:** محدود به `path: "/api/auth"` تا در درخواست‌های عادی صفحات ارسال نشود.

---

## ۴. محافظت Redirect و OAuth Callback
- **جلوگیری از Open Redirect:** کال‌بک `redirect({ url, baseUrl })` در `src/lib/auth/config.ts` تنها مسیرهای نسبی داخلی (`/path` و نه `//evil.com`) یا URLهای هم‌مبدأ (`parsed.origin === baseUrl`) را مجاز می‌داند.
- **آدرس‌های OAuth Callback مورد نیاز در پنل Google / GitHub:**
  - محلی: `http://localhost:3000/api/auth/callback/google` و `http://localhost:3000/api/auth/callback/github`
  - Production: `https://your-domain.com/api/auth/callback/google` و `https://your-domain.com/api/auth/callback/github`

---

## ۵. مجوزدهی سمت سرور، ایزوله‌سازی Workspace و بومی‌سازی خطاها
- `requireAuthenticatedUser` در سرور ابتدا توکن `Bearer` / کوکی `cadence_access_token` و فعال بودن `RefreshSession` در MongoDB را بررسی می‌کند و سپس در صورت نیاز به نشست Auth.js بازگشت می‌کند.
- تمامی مسیرهای `/api/workspaces/[workspaceId]/*` به‌صورت مستقل از UI، عضویت کاربر در آن Workspace (`requireWorkspaceAccess`) و نقش سرور (`assertPermission`) را چک می‌کنند.
- تمام خطاهای احراز هویت (`UNAUTHORIZED`، `TOKEN_EXPIRED`، `SESSION_REVOKED`، `INVALID_PASSWORD`، `EMAIL_EXISTS`، `RATE_LIMITED`، خطای ورود نامعتبر و خطای OAuth) از طریق `useNotify()` به هر دو زبان فارسی و انگلیسی ترجمه می‌شوند و هیچ Stack Trace یا Secret به مرورگر ارسال نمی‌گردد.

---

## ۶. نتایج آزمون زنده احراز هویت در حالت Production
در تست زنده روی `npm run start`:
- درخواست بدون نشست به `/api/users/me` ← **`401 Unauthorized`**
- ورود با Demo Credentials (`POST /api/auth/callback/demo`) ← **`302`** و صدور `authjs.session-token`
- صدور توکن دوتوکنه (`POST /api/auth/token/issue`) ← **`200`**
- دریافت پروفایل احرازشده (`GET /api/users/me`) ← **`200`**
- دسترسی به صفحات محافظت‌شده `/app/design-team/*` ← **`200`**
- دسترسی کراس‌تنت به Workspace غیرمجاز ← **`404`** (مسدود)
- خروج (`POST /api/auth/logout`) ← **`200`** و ابطال نشست در دیتابیس
