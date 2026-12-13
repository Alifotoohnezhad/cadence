# مستندات سیستم ارسال ایمیل تراکنشی دوزبانه (`EMAIL_SYSTEM_FA.md`)

## ۱. نمای کلی معماری
سیستم ارسال ایمیل Cadence به‌صورت کاملاً ماژولار، صرفاً در سمت سرور (`Server-Only`) و با پشتیبانی بومی از زبان **گیرنده** (فارسی `RTL` و انگلیسی `LTR`) پیاده‌سازی شده است.

### ساختار فایل‌ها
- `src/lib/email/email.types.ts`: تعریف تایپ‌های دقیق برای ۹ رویداد ایمیلی.
- `src/lib/email/email.templates.ts`: قالب‌های HTML و Text مجزا با هویت بصری Royal Amethyst برای زبان‌های انگلیسی (`dir="ltr"`) و فارسی (`dir="rtl"`) + ایمن‌سازی کامل در برابر XSS.
- `src/lib/email/email.provider.ts`: آداپتور HTTPS سرویس **Resend** با اعتبارسنجی آدرس ایمیل، ارسال هدر `Idempotency-Key` و مکانیزم Retry خودکار (تا ۲ تلاش مجدد با backoff برای خطاهای موقت `429` و `5xx`).
- `src/lib/email/email.service.ts`: سرویس هماهنگ‌کننده (Orchestrator) شامل تشخیص زبان گیرنده از MongoDB، بررسی Idempotency، رعایت تنظیمات ایمیلی کاربر، ثبت لاگ تحویل و ارسال غیرمسدودکننده (`dispatchLocalizedEmailEvent`).
- `src/models/EmailLog.model.ts`: مدل MongoDB برای ثبت وضعیت تحویل (`sent` / `failed` / `skipped`)، تعداد تلاش‌ها، شناسه پیام Resend و جلوگیری از ارسال تکراری با ایندکس یکتا روی `idempotencyKey` (با پاکسازی خودکار ۹۰ روزه TTL).

---

## ۲. رویدادهای ایمیلی پشتیبانی‌شده
| رویداد (`eventType`) | زمان ارسال (پس از موفقیت تراکنش DB) | مسیر API متصل |
| --- | --- | --- |
| `workspace_invitation` | دعوت عضو جدید به فضای کاری (با لینک امن ۴۸ ساعته و نقش) | `POST /api/workspaces/[workspaceId]/invitations` |
| `task_assigned` | ساخت تسک جدید و تخصیص به کارمند | `POST /api/workspaces/[workspaceId]/tasks` |
| `task_reassigned` | افزودن مسئول جدید هنگام ویرایش تسک | `PATCH /api/workspaces/[workspaceId]/tasks/[taskId]` |
| `task_pending_approval` | ارسال تسک به ستون `pending_approval` (از طریق Drag & Drop یا ویرایش) برای تأییدکنندگان | `PATCH .../tasks/[taskId]` و `PATCH .../tasks/[taskId]/move` |
| `task_approved` | تأیید نهایی تسک توسط مدیر و انتقال به `done` | `POST /api/workspaces/[workspaceId]/tasks/[taskId]/approval` |
| `task_rejected` | درخواست اصلاح توسط مدیر همراه با متن توضیح (`reason`) | `POST /api/workspaces/[workspaceId]/tasks/[taskId]/approval` |
| `role_changed` | تغییر نقش یا دسترسی‌های سفارشی عضو تیم | `PATCH /api/workspaces/[workspaceId]/members/[membershipId]` |
| `member_removed` | حذف عضو از فضای کاری | `DELETE /api/workspaces/[workspaceId]/members/[membershipId]` |
| `password_changed` | هشدار امنیتی پس از تغییر رمز عبور و خروج از سایر دستگاه‌ها | `PUT /api/users/me` |

---

## ۳. نحوه کارکرد بومی‌سازی بر اساس زبان گیرنده
- در مدل کاربر (`UserModel`) فیلدهای `preferredLocale` (`en` | `fa`) و `emailNotificationsEnabled` (`boolean`) ذخیره می‌شوند.
- هر زمان کاربر در نوار بالایی زبان را با دکمه `EN | فا` تغییر دهد (`POST /api/locale`)، علاوه بر کوکی مرورگر، فیلد `preferredLocale` در MongoDB نیز به‌روزرسانی می‌شود.
- هنگام تولید ایمیل، سرویس `resolveRecipientPreferences` زبان **گیرنده** را از دیتابیس می‌خواند و هرگز از زبان فرد انجام‌دهنده عملیات (Actor) استفاده نمی‌کند:
  - اگر مدیر فارسی‌زبان تسکی را به کارمند انگلیسی‌زبان محول کند، ایمیل کارمند به **انگلیسی LTR** تولید می‌شود.
  - و برعکس، اگر مدیر انگلیسی‌زبان تسک کارمند فارسی‌زبان را تأیید کند، ایمیل به **فارسی RTL** تولید می‌شود.

---

## ۴. Idempotency، کنترل خطا و ترجیحات کاربر
- **عدم مسدود کردن UI:** ایمیل‌های گردش کار از طریق `dispatchLocalizedEmailEvent` پس از ذخیره موفق در دیتابیس به‌صورت پس‌زمینه اجرا می‌شوند تا سرعت پاسخ API کاهش نیابد.
- **جلوگیری از ارسال تکراری:** هر رویداد دارای یک `idempotencyKey` یکتاست که هم در `EmailLogModel` بررسی می‌شود و هم در هدر `Idempotency-Key` به Resend ارسال می‌گردد.
- **احترام به تنظیمات کاربر:** کاربر می‌تواند در بخش `Settings > Account & Profile` دریافت ایمیل‌های گردش کار را روشن/خاموش کند؛ اما ایمیل‌های حیاتی امنیتی و دعوت‌نامه (`password_changed` و `workspace_invitation`) همیشه ارسال می‌شوند.
- **ثبت خطاها:** خطاهای شبکه یا ریجکت شدن توسط Resend هرگز به‌صورت خاموش نادیده گرفته نمی‌شوند و با وضعیت `failed` و علت کوتاه‌شده در کلکسیون `emaillogs` ثبت می‌گردند.

---

## ۵. تنظیمات محیطی مورد نیاز (صرفاً Server-Side)
هرگز از پیشوند `NEXT_PUBLIC_` برای کلید ایمیل استفاده **نکنید**. متغیرهای زیر فقط در `.env.local` تنظیم می‌شوند:
```env
RESEND_API_KEY=re_replace_with_your_resend_api_key
EMAIL_FROM=Cadence <onboarding@resend.dev>
```
> **نکته مهم تست واقعی ارسال ایمیل:** تا زمانی که کلید معتبر `RESEND_API_KEY` در `.env.local` تنظیم نشده باشد، سیستم ایمیل‌ها را با وضعیت `skipped` در دیتابیس ثبت کرده و بدون کرش، لینک دعوت را در رابط کاربری در دسترس قرار می‌دهد. برای ارسال واقعی ایمیل به آدرس‌های غیر از ایمیل حساب Resend خودتان، لازم است دامنه خود را در پنل Resend تأیید (Verify) کرده و در `EMAIL_FROM` قرار دهید.
