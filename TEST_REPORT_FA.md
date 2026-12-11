# گزارش جامع تست‌ها و اعتبارسنجی Production (`TEST_REPORT_FA.md`)

## ۱. خلاصه نتایج اجرا (تأییدشده به‌صورت واقعی)
| آزمون / بررسی | دستور اجراشده | نتیجه | جزئیات |
| --- | --- | --- | --- |
| اعتبارسنجی TypeScript | `npm run typecheck` (`tsc --noEmit`) | **موفق (Exit 0)** | ۰ خطای تایپ در کل پروژه |
| بررسی کیفیت کد ESLint | `npm run lint` (`next lint`) | **موفق (Exit 0)** | `No ESLint warnings or errors` |
| تست‌های واحد و یکپارچه | `npm run test` (`vitest run`) | **موفق — ۳۵ از ۳۵ تست** | ۶ فایل تست همگی پاس شدند |
| بیلد پاک Production | `npm run build` (`prebuild` + `next build`) | **موفق (Exit 0)** | پاکسازی `.next` + کامپایل در `26.2s` + تولید ۲۳ صفحه استاتیک |
| اعتبارسنجی مانیفست Production | `node scripts/verify-prod-build.mjs` | **موفق (Exit 0)** | `version=3, dataRoutes=0` (آرایه معتبر) |
| تست زنده سرور Production | `npm run start` روی پورت `3097` + MongoDB | **موفق** | آماده‌سازی در `1881ms` بدون خطای `dataRoutes` یا `UntrustedHost` |

---

## ۲. فهرست ۶ مجموعه تست Vitest (۳۵ تست پاس‌شده)
1. **`tests/unit/i18n-parity.test.ts` (۴ تست):**
   - برابری ۱۰۰٪ کلیدهای `messages/en.json` و `messages/fa.json`
   - غیرخالی بودن تمامی مقادیر ترجمه در هر دو زبان
   - نبود هیچ‌گونه رشته فنی `RESEND_API_KEY` یا `.env.local` در ترجمه‌های UI
   - صحت عناوین متادیتای دوزبانه صفحات (از جمله `اعضا و سطوح دسترسی` و `Members & RBAC`)
2. **`tests/unit/redux-store.test.ts` (۴ تست):**
   - ایزوله بودن `makeStore()` میان درخواست‌های مختلف (عدم نشت داده در SSR)
   - Optimistic Update نام پروفایل و Rollback کامل در خطا + `clearUser()`
   - به‌روزرسانی آنی نام فضای کاری و شمارنده بج‌های `pendingApprovalsCount` و `unreadNotificationsCount` (با کف صفر)
   - مدیریت وضعیت Sidebar و تغییر پالت در `uiSlice`
3. **`tests/unit/email-system.test.ts` (۵ تست):**
   - تولید ایمیل بومی فارسی (`dir="rtl"`) و انگلیسی (`dir="ltr"`) صرفاً بر اساس زبان گیرنده
   - ایمن‌سازی XSS در عنوان تسک و دلیل رد تسک (`<script>` و `<img onerror>`)
   - رندر موفق تمام رویدادهای ایمیلی پشتیبانی‌شده در هر دو زبان
   - رد ایمن آدرس ایمیل نامعتبر بدون کرش
   - رد شدن امن (`skipped`) در صورت تنظیم نبودن `RESEND_API_KEY`
4. **`tests/unit/permissions.test.ts` (۶ تست):** ماتریس RBAC پنج‌سطحی و مجوزهای سفارشی کارمند.
5. **`tests/unit/auth-and-security.test.ts` (۸ تست):** اعتبارسنجی اسکیماهای Auth، قدرت رمز عبور و Rate Limiting.
6. **`tests/unit/token-and-security.test.ts` (۸ تست):** امضا، انقضا، دستکاری JWT HS256 و هش SHA-256 توکن‌ها.

---

## ۳. نتایج تست زنده سرور Production (`npm run start`)
تمامی درخواست‌های زیر به‌صورت واقعی روی سرور `next start` اجرا و ثبت شدند:
- `GET /api/health` ← `200 OK` (`{"status":"healthy"}`)
- `GET /` ← `200/200` · EN: `Cadence — Multi-Tenant Project Management & Team Collaboration SaaS` · FA: `Cadence — پلتفرم چندسازمانی مدیریت پروژه و همکاری تیمی`
- `GET /architecture` ← `200/200` (SSG استاتیک)
- `GET /login` ← `200/200` · EN: `Sign In | Cadence` · FA: `ورود به حساب | Cadence`
- `GET /register` ← `200/200` · EN: `Create Account | Cadence` · FA: `ایجاد حساب کاربری | Cadence`
- `GET /robots.txt` و `GET /sitemap.xml` ← `200`
- `GET /api/users/me` (بدون احراز هویت) ← `401 Unauthorized`
- `GET /invite/invalid-test-token-123456` ← `200` · EN: `Team Invitation | Cadence` · FA: `دعوت‌نامه تیمی | Cadence` · `noindex=true`
- `POST /api/auth/callback/demo` (با `AUTH_TRUST_HOST=true`) ← `302` + صدور `authjs.session-token`
- `POST /api/auth/token/issue` ← `200` + صدور کوکی‌های دوتوکنه `HttpOnly`
- `GET /api/users/me` (احرازشده) ← `200` (بازگشت زنده نام کاربر از MongoDB)
- `GET /app/design-team` ← `200/200` · EN: `Workspace Overview | Cadence` · FA: `نمای کلی فضای کاری | Cadence` · `noindex=true`
- `GET /app/design-team/members` ← `200/200` · EN: `Members & RBAC | Cadence` · FA: `اعضا و سطوح دسترسی | Cadence` · `noindex=true`
- `GET /app/design-team/settings` ← `200/200` · EN: `Settings | Cadence` · FA: `تنظیمات | Cadence` · `noindex=true`
- `GET /app/design-team/projects` ← `200/200` · EN: `Projects | Cadence` · FA: `پروژه‌ها | Cadence` · `noindex=true`
- `GET /app/design-team/approvals` ← `200/200` · EN: `Manager Approvals | Cadence` · FA: `صف تأیید مدیر | Cadence` · `noindex=true`
- `GET /api/workspaces/000000000000000000000000/tasks` (تست نفوذ کراس‌تنت) ← `404` (مسدود)
- `POST /api/auth/logout` ← `200` (ابطال نشست و پاکسازی کوکی‌ها)

---

## ۴. محدودیت‌های تست
- تست ارسال واقعی ایمیل به سرور `api.resend.com` به‌دلیل نبود کلید فعال در محیط تست اجرا نشد؛ منطق تولید قالب، انتخاب زبان گیرنده، جلوگیری از XSS و مدیریت خطا به‌صورت کامل با Vitest تست شده است. پس از قرار دادن `RESEND_API_KEY` معتبر در `.env.local`، ارسال واقعی را با یک آدرس ایمیل تستی بررسی کنید.
- تست‌های مرورگری E2E (`npm run test:e2e` با Playwright) در این مرحله اجرا نشده‌اند و آماده گسترش در مرحله بعدی هستند.
