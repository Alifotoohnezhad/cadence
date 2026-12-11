# ممیزی وابستگی‌ها و پاکسازی `node_modules` (`DEPENDENCY_AUDIT_FA.md`)

## ۱. روش ممیزی
تمامی وابستگی‌های `package.json` به‌صورت خودکار در سراسر `src/`، `scripts/`، `tests/` و فایل‌های پیکربندی (`next.config.ts`, `tailwind.config.ts`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.ts`) اسکن شدند و با خروجی `npm ls --depth=0` و `npm audit --omit=dev` تطبیق داده شدند.

---

## ۲. وابستگی‌های اضافه‌شده (و دلیل هرکدام)
| پکیج | نسخه نصب‌شده | دلیل فنی |
| --- | --- | --- |
| `@reduxjs/toolkit` | `2.16.0` | مدیریت متمرکز وضعیت کلاینت (اسلایس‌های `user`، `workspace`، `ui`) و کش/میوتیشن RTK Query با Optimistic Updates و Rollback خودکار |
| `react-redux` | `9.3.1` | اتصال رسمی و تایپ‌شده React 19 به Redux Store (`StoreProvider`, `useAppDispatch`, `useAppSelector`) |

---

## ۳. وابستگی‌های حذف‌شده (تأییدشده با ۰ مصرف واقعی)
حذف این ۱۵ وابستگی مستقیم منجر به حذف **۴۵ پکیج** از `node_modules` و به‌روزرسانی دقیق `package-lock.json` شد:

| پکیج حذف‌شده | دلیل تأییدشده برای حذف |
| --- | --- |
| `@tanstack/react-query` | ۰ مصرف در کل پروژه؛ جایگزین‌شده با RTK Query |
| `zustand` | تنها در `src/stores/ui.store.ts` (با ۰ مصرف‌کننده) بود که کاملاً با Redux `uiSlice` جایگزین و حذف شد |
| `socket.io` | ۰ مصرف در کل پروژه (بدون سرور WebSocket جداگانه) |
| `socket.io-client` | ۰ مصرف در کل پروژه |
| `@fontsource-variable/inter` | ۰ مصرف؛ فونت‌ها به فایل‌های محلی `public/fonts/iransans/*` و `public/fonts/inter/*` منتقل شده‌اند |
| `@dnd-kit/sortable` | ۰ ایمپورت در کد (صرفاً `@dnd-kit/core` و `@dnd-kit/utilities` در کانبان مصرف می‌شوند) |
| `@radix-ui/react-avatar` | ۰ مصرف |
| `@radix-ui/react-checkbox` | ۰ مصرف |
| `@radix-ui/react-dialog` | ۰ مصرف |
| `@radix-ui/react-dropdown-menu` | ۰ مصرف |
| `@radix-ui/react-popover` | ۰ مصرف |
| `@radix-ui/react-select` | ۰ مصرف |
| `@radix-ui/react-switch` | ۰ مصرف |
| `@radix-ui/react-tabs` | ۰ مصرف |
| `@radix-ui/react-tooltip` | ۰ مصرف (تنها `@radix-ui/react-slot` در `button.tsx` استفاده می‌شود و حفظ گردید) |

---

## ۴. گزارش آسیب‌پذیری‌های `npm audit --omit=dev`
در اسکن واقعی `npm audit --omit=dev` تعداد **۸ آسیب‌پذیری** گزارش شد که **همگی نیازمند ارتقای نسخه‌های Major/Breaking** هستند (بنابراین طبق قاعده عدم ارتقای کورکورانه بدون تأیید شما، فعلاً دستکاری نشدند):
1. **`next-auth@5.0.0-beta.25` (`@auth/core <= 0.41.2` — Critical):** رفع در `next-auth@5.0.0-beta.32` (تغییر نسخه خارج از رنج ثابت فعلی).
2. **`mongoose@8.24.13` (`mongodb` driver — Critical):** رفع در `mongoose@9.x` (Breaking Change).
3. **`next@15.5.29` (`postcss` داخلی — High):** رفع در `next@16.5.1` (Breaking Change؛ نیازمند مهاجرت به Next.js 16).
4. **`zod@3.25.76` (High):** رفع در `zod@4.6.7` (Breaking Change؛ سینتکس Zod v4).
5. **`next-intl@3.26.5` (Moderate):** رفع در `next-intl@4.17.2` (Breaking Change).

> **توصیه مرحله بعدی (با تأیید شما):** ارتقای `next-auth` به جدیدترین نسخه `5.0.0-beta.32` کم‌ریسک‌ترین گام امنیتی فوری است؛ سایر ارتقاها (`next@16`، `mongoose@9`، `zod@4`، `next-intl@4`) بهتر است در یک برنچ اختصاصی مهاجرت با تست کامل انجام شوند.
