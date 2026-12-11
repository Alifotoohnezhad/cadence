# معماری Redux Toolkit، RTK Query و به‌روزرسانی آنی رابط کاربری (`REDUX_ARCHITECTURE_FA.md`)

## ۱. هدف و فلسفه طراحی در Next.js App Router
در معماری App Router، داده‌های اولیه صفحات همچنان توسط **Server Components** در سمت سرور خوانده می‌شوند تا SEO، امنیت و سرعت بارگذاری اولیه حفظ شود. **Redux Toolkit + RTK Query** دقیقاً برای آن دسته از وضعیت‌های مشترک کلاینت و همگام‌سازی فوری Mutationها به کار گرفته شده است که باید بلافاصله در چندین بخش رابط کاربری (Sidebar، هدر، داشبورد، تنظیمات، جدول اعضا و بج‌های اعلان) بدون Refresh دستی صفحه منعکس شوند.

---

## ۲. ساختار پوشه `src/store/`
- `src/store/store.ts`: تابع کارخانه‌ای `makeStore()` که برای هر نشست کلاینت و هر درخواست SSR یک Store مجزا می‌سازد (حذف کامل ریسک نشت داده بین کاربران مختلف در SSR).
- `src/store/provider.tsx`: کامپوننت سبک `StoreProvider` با `useRef<AppStore | null>(null)` متصل به `AppProviders`.
- `src/store/hooks.ts`: هوک‌های تایپ‌شده `useAppDispatch`، `useAppSelector` و `useAppStore`.
- `src/store/slices/user.slice.ts`: مدیریت اطلاعات زنده کاربر جاری (`id`, `name`, `email`, `image`, `preferredLocale`, `preferredTheme`, `emailNotificationsEnabled`).
- `src/store/slices/workspace.slice.ts`: مدیریت فضای کاری فعال، فهرست فضاهای کاری، و شمارنده‌های زنده `pendingApprovalsCount` و `unreadNotificationsCount`.
- `src/store/slices/ui.slice.ts`: مدیریت وضعیت Sidebar (جمع/باز)، منوی موبایل، منوی فرمان `⌘K` و پالت رنگی فعال (جایگزین کامل `zustand` و فایل قدیمی `src/stores/ui.store.ts`).
- `src/store/api/cadence.api.ts`: لایه RTK Query با `cadenceBaseQuery` متصل به `apiFetch` (حفظ خودکار مکانیزم چرخش توکن `HttpOnly` روی خطای `401 TOKEN_EXPIRED`).

---

## ۳. حل ریشه‌ای مشکل عدم نمایش آنی تغییر نام پروفایل
### ریشه مشکل قبلی:
1. `WorkspaceLayout` و `SettingsPage` نام کاربر را از کوکی JWT قدیمی Auth.js (`session.user.name`) می‌خواندند که تا زمان خروج و ورود مجدد تغییر نمی‌کرد.
2. پس از موفقیت `PATCH /api/users/me`، کامپوننت‌های `AppShell` (کارت کاربر در Sidebar)، `WorkspaceOverviewPage` (خوشامدگویی داشبورد) و `MembersRbacPanel` (ردیف «شما») به هیچ Store مشترکی متصل نبودند.

### راه‌حل پیاده‌سازی‌شده (دولایه — فوری + پایدار):
1. **لایه کلاینت (آنی با Optimistic UI + Rollback):**
   - هنگام ذخیره پروفایل در `SettingsSuite`، میوتیشن `useUpdateProfileMutation` در `onQueryStarted` یک اسنپ‌شات از وضعیت قبلی می‌گیرد و بلافاصله `patchUserProfile` را دیسپچ می‌کند.
   - تمام مشترکین `state.user.name` (`AppShell` Sidebar، `LiveGreeting` در داشبورد، `SettingsSuite` و ردیف `(You)` در `MembersRbacPanel`) **در همان لحظه** نام جدید را نمایش می‌دهند.
   - در صورت خطای شبکه یا سرور، اسنپ‌شات قبلی به‌صورت خودکار بازگردانی (Rollback) می‌شود و پیام خطای بومی نمایش داده می‌شود.
2. **لایه سرور (پایداری پس از Refresh مرورگر):**
   - `WorkspaceLayout`، `WorkspaceOverviewPage` و `SettingsPage` اکنون نام و تنظیمات کاربر را به‌صورت موازی مستقیماً از `UserModel` در MongoDB می‌خوانند و به `AppShell` می‌دهند تا پس از هر بار Refresh نیز داده تازه و دقیق نمایش داده شود.

---

## ۴. سایر جریان‌های Real-Time UI همگام‌سازی‌شده
- **تغییر نام فضای کاری:** `useUpdateWorkspaceMutation` نام فضای کاری را به‌صورت Optimistic در Sidebar Switcher و Breadcrumbs به‌روزرسانی کرده و در خطا Rollback می‌کند.
- **صف تأیید مدیر و کانبان:** تأیید/رد تسک در `ApprovalsQueue` یا جابه‌جایی کارت به/از `pending_approval` در `KanbanBoard` و `TaskDetailDrawer` شمارنده بج `صف تأیید مدیر` در Sidebar را لحظه‌ای کم یا زیاد می‌کند.
- **صندوق اعلان‌ها (`InboxCenter`):** خواندن تک اعلان یا «خواندن همه» بلافاصله شمارنده زنگوله هدر و بج Inbox در Sidebar را با Rollback در خطا به‌روزرسانی می‌کند.
- **اعضا، دعوت‌نامه‌ها و پروژه‌ها:** افزودن، حذف و تغییر دسترسی اعضا/پروژه‌ها با Optimistic UI، دیالوگ تأیید `ConfirmDialog` و Rollback خودکار انجام می‌شود.
- **پاکسازی کامل هنگام خروج:** `SignOutButton` با دیسپچ `clearUser()`، `clearWorkspace()` و `cadenceApi.util.resetApiState()` مانع از باقی ماندن کش کاربر قبلی در مرورگر می‌شود.

---

## ۵. تصمیم معماری درباره WebSocket / SSE
در این نسخه به جای افزودن زیرساخت WebSocket خارجی بلااستفاده (`socket.io` حذف شد)، از الگوی استاندارد **RTK Query + Optimistic Updates + Tag Invalidation** استفاده شده است که کاملاً با معماری Serverless/Next.js سازگار بوده و بدون سربار اضافی، همگام‌سازی فوری و بدون باگ را در تمام اکشن‌های کاربر فراهم می‌کند.
