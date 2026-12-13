import type { CadenceEmailEvent, RenderedEmail } from "@/lib/email/email.types";
import type { LocaleCode, TaskPriority, WorkspaceRole } from "@/types/domain";

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const ROLE_LABELS: Record<LocaleCode, Record<WorkspaceRole, string>> = {
  en: { owner: "Owner", admin: "Admin", manager: "Manager", member: "Member", guest: "Guest" },
  fa: { owner: "مالک", admin: "ادمین", manager: "سرپرست", member: "کارمند", guest: "مهمان" },
};

const PRIORITY_LABELS: Record<LocaleCode, Record<TaskPriority, string>> = {
  en: { low: "Low", medium: "Medium", high: "High", urgent: "Urgent" },
  fa: { low: "کم", medium: "متوسط", high: "بالا", urgent: "فوری" },
};

function renderEmailShell(params: {
  locale: LocaleCode;
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerNote?: string;
}): string {
  const isRtl = params.locale === "fa";
  const dir = isRtl ? "rtl" : "ltr";
  const align = isRtl ? "right" : "left";
  const font = isRtl
    ? "Tahoma, 'Segoe UI', Arial, sans-serif"
    : "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";

  const footerBrand = isRtl
    ? "ارسال‌شده از پلتفرم مدیریت پروژه Cadence"
    : "Sent by Cadence — Multi-Tenant Team Workspace";

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `
        <div style="margin:24px 0 20px;">
          <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block; background:#6A2FC8; color:#FFFFFF; text-decoration:none; padding:12px 24px; border-radius:10px; font-weight:700; font-size:14px;">
            ${escapeHtml(params.ctaLabel)}
          </a>
        </div>
        <p style="margin:0 0 12px; color:#9D71E8; font-size:12px; line-height:1.6;">
          ${isRtl ? "در صورت باز نشدن دکمه، این لینک را کپی کنید:" : "If the button does not work, copy this link:"}<br/>
          <span dir="ltr" style="word-break:break-all; color:#D1B8FF;">${escapeHtml(params.ctaUrl)}</span>
        </p>
      `
      : "";

  const extraFooter = params.footerNote
    ? `<p style="margin:12px 0 0; color:#D1B8FF; font-size:12px; line-height:1.6;">${escapeHtml(params.footerNote)}</p>`
    : "";

  return `<!doctype html>
<html lang="${params.locale}" dir="${dir}">
  <body style="margin:0; padding:24px 12px; background:#0B0720; color:#F2E9FF; font-family:${font}; direction:${dir}; text-align:${align};">
    <div style="max-width:560px; margin:0 auto; background:#160D38; border:1px solid rgba(157,113,232,0.35); border-radius:16px; padding:28px;">
      <div style="margin-bottom:20px; border-bottom:1px solid rgba(157,113,232,0.2); padding-bottom:14px;">
        <span style="display:inline-block; background:#6A2FC8; color:#FFFFFF; font-weight:800; font-size:13px; padding:5px 11px; border-radius:8px; letter-spacing:0.06em;">CADENCE</span>
      </div>
      <h1 style="margin:0 0 14px; color:#F2E9FF; font-size:20px; line-height:1.45;">${escapeHtml(params.heading)}</h1>
      <div style="color:#E6D7FF; font-size:14px; line-height:1.75;">
        ${params.bodyHtml}
      </div>
      ${ctaHtml}
      ${extraFooter}
      <div style="margin-top:24px; padding-top:16px; border-top:1px solid rgba(157,113,232,0.2); color:#9D71E8; font-size:11px;">
        ${escapeHtml(footerBrand)}
      </div>
    </div>
  </body>
</html>`;
}

/**
 * Renders separate, native Persian (RTL) and English (LTR) transactional email templates
 * strictly in the RECIPIENT's preferred language.
 */
export function renderLocalizedEmail(event: CadenceEmailEvent, locale: LocaleCode): RenderedEmail {
  const isFa = locale === "fa";

  switch (event.type) {
    case "workspace_invitation": {
      const roleLabel = ROLE_LABELS[locale][event.role];
      const hours = event.expiresInHours ?? 48;
      const subject = isFa
        ? `دعوت به فضای کاری «${event.workspaceName}» در Cadence`
        : `${event.inviterName} invited you to ${event.workspaceName} on Cadence`;
      const heading = isFa
        ? `به فضای کاری «${event.workspaceName}» دعوت شده‌اید`
        : `You're invited to ${event.workspaceName}`;
      const bodyHtml = isFa
        ? `<p style="margin:0 0 12px;"><strong>${escapeHtml(event.inviterName)}</strong> شما را برای پیوستن به فضای کاری <strong>${escapeHtml(event.workspaceName)}</strong> با نقش <strong>${escapeHtml(roleLabel)}</strong> دعوت کرده است.</p>`
        : `<p style="margin:0 0 12px;"><strong>${escapeHtml(event.inviterName)}</strong> invited you to join <strong>${escapeHtml(event.workspaceName)}</strong> as <strong>${escapeHtml(roleLabel)}</strong>.</p>`;
      const footerNote = isFa
        ? `این لینک دعوت امن تا ${hours} ساعت آینده معتبر است.`
        : `This secure single-use invitation expires in ${hours} hours.`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "پذیرش دعوت‌نامه" : "Accept Invitation",
          ctaUrl: event.inviteUrl,
          footerNote,
        }),
        text: `${heading}\n${event.inviteUrl}`,
      };
    }

    case "task_assigned":
    case "task_reassigned": {
      const isReassign = event.type === "task_reassigned";
      const priorityLabel = event.priority ? PRIORITY_LABELS[locale][event.priority] : null;
      const subject = isFa
        ? isReassign
          ? `بازتخصیص تسک: ${event.taskTitle} — Cadence`
          : `تسک جدید به شما محول شد: ${event.taskTitle} — Cadence`
        : isReassign
          ? `Task reassigned to you: ${event.taskTitle} — Cadence`
          : `New task assigned: ${event.taskTitle} — Cadence`;
      const heading = isFa
        ? isReassign
          ? "یک تسک به شما بازتخصیص داده شد"
          : "یک تسک جدید به شما محول شد"
        : isReassign
          ? "A task has been reassigned to you"
          : "A new task has been assigned to you";

      const metaRows: string[] = [];
      metaRows.push(
        isFa
          ? `<li><strong>فضای کاری:</strong> ${escapeHtml(event.workspaceName)}</li>`
          : `<li><strong>Workspace:</strong> ${escapeHtml(event.workspaceName)}</li>`
      );
      metaRows.push(
        isFa
          ? `<li><strong>تخصیص‌دهنده:</strong> ${escapeHtml(event.assignedByName)}</li>`
          : `<li><strong>Assigned by:</strong> ${escapeHtml(event.assignedByName)}</li>`
      );
      if (priorityLabel) {
        metaRows.push(
          isFa
            ? `<li><strong>اولویت:</strong> ${escapeHtml(priorityLabel)}</li>`
            : `<li><strong>Priority:</strong> ${escapeHtml(priorityLabel)}</li>`
        );
      }
      if (event.dueDate) {
        metaRows.push(
          isFa
            ? `<li><strong>موعد تحویل:</strong> <span dir="ltr">${escapeHtml(event.dueDate)}</span></li>`
            : `<li><strong>Due date:</strong> ${escapeHtml(event.dueDate)}</li>`
        );
      }

      const summaryHtml = event.taskSummary
        ? `<p style="margin:8px 0 12px; color:#D1B8FF;">${escapeHtml(event.taskSummary.slice(0, 280))}</p>`
        : "";

      const bodyHtml = `
        <p style="margin:0 0 8px; font-size:16px; font-weight:700; color:#FFFFFF;">${escapeHtml(event.taskTitle)}</p>
        ${summaryHtml}
        <ul style="margin:12px 0; padding:12px 20px; background:rgba(106,47,200,0.16); border-radius:10px; list-style:none;">
          ${metaRows.join("")}
        </ul>
      `;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "مشاهده تسک" : "Open Task",
          ctaUrl: event.taskUrl,
        }),
        text: `${heading}: ${event.taskTitle}\n${event.taskUrl}`,
      };
    }

    case "task_approved": {
      const subject = isFa
        ? `تسک شما تأیید نهایی شد: ${event.taskTitle} — Cadence`
        : `Task approved: ${event.taskTitle} — Cadence`;
      const heading = isFa ? "تسک شما تأیید نهایی شد" : "Your task was approved";
      const bodyHtml = isFa
        ? `<p style="margin:0;"><strong>${escapeHtml(event.approvedByName)}</strong> تسک <strong>«${escapeHtml(event.taskTitle)}»</strong> را در فضای کاری <strong>${escapeHtml(event.workspaceName)}</strong> تأیید نهایی کرد و به ستون تکمیل‌شده منتقل نمود.</p>`
        : `<p style="margin:0;"><strong>${escapeHtml(event.approvedByName)}</strong> approved <strong>"${escapeHtml(event.taskTitle)}"</strong> in <strong>${escapeHtml(event.workspaceName)}</strong> and moved it to Done.</p>`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "مشاهده تسک" : "View Task",
          ctaUrl: event.taskUrl,
        }),
        text: `${heading}: ${event.taskTitle}\n${event.taskUrl}`,
      };
    }

    case "task_rejected": {
      const subject = isFa
        ? `درخواست اصلاح روی تسک: ${event.taskTitle} — Cadence`
        : `Changes requested on task: ${event.taskTitle} — Cadence`;
      const heading = isFa ? "درخواست اصلاح از سوی مدیر" : "Changes requested by manager";
      const reasonBlock = event.reason
        ? `<div style="margin:14px 0; padding:12px 14px; background:rgba(245,158,11,0.14); border:1px solid rgba(245,158,11,0.4); border-radius:10px; color:#FDE68A;"><strong>${isFa ? "توضیح مدیر:" : "Manager feedback:"}</strong><br/>${escapeHtml(event.reason)}</div>`
        : "";
      const bodyHtml = isFa
        ? `<p style="margin:0;"><strong>${escapeHtml(event.reviewerName)}</strong> روی تسک <strong>«${escapeHtml(event.taskTitle)}»</strong> در فضای کاری <strong>${escapeHtml(event.workspaceName)}</strong> درخواست اصلاح ثبت کرده و آن را به وضعیت «در حال انجام» بازگردانده است.</p>${reasonBlock}`
        : `<p style="margin:0;"><strong>${escapeHtml(event.reviewerName)}</strong> requested changes on <strong>"${escapeHtml(event.taskTitle)}"</strong> in <strong>${escapeHtml(event.workspaceName)}</strong> and returned it to In Progress.</p>${reasonBlock}`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "بازبینی و اصلاح تسک" : "Review Task",
          ctaUrl: event.taskUrl,
        }),
        text: `${heading}: ${event.taskTitle}\n${event.reason ?? ""}\n${event.taskUrl}`,
      };
    }

    case "task_pending_approval": {
      const subject = isFa
        ? `تسک آماده تأیید نهایی: ${event.taskTitle} — Cadence`
        : `Task awaiting approval: ${event.taskTitle} — Cadence`;
      const heading = isFa ? "تسک جدید در صف تأیید نهایی" : "Task submitted for manager approval";
      const bodyHtml = isFa
        ? `<p style="margin:0;"><strong>${escapeHtml(event.submittedByName)}</strong> تسک <strong>«${escapeHtml(event.taskTitle)}»</strong> را در فضای کاری <strong>${escapeHtml(event.workspaceName)}</strong> برای بررسی و تأیید نهایی شما ارسال کرده است.</p>`
        : `<p style="margin:0;"><strong>${escapeHtml(event.submittedByName)}</strong> submitted <strong>"${escapeHtml(event.taskTitle)}"</strong> in <strong>${escapeHtml(event.workspaceName)}</strong> for your final review and sign-off.</p>`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "ورود به صف تأیید" : "Open Approval Queue",
          ctaUrl: event.approvalsUrl,
        }),
        text: `${heading}: ${event.taskTitle}\n${event.approvalsUrl}`,
      };
    }

    case "role_changed": {
      const roleLabel = ROLE_LABELS[locale][event.newRole];
      const subject = isFa
        ? `تغییر سطح دسترسی شما در «${event.workspaceName}» — Cadence`
        : `Your workspace role was updated in ${event.workspaceName} — Cadence`;
      const heading = isFa ? "سطح دسترسی شما به‌روزرسانی شد" : "Your workspace permissions changed";
      const bodyHtml = isFa
        ? `<p style="margin:0;"><strong>${escapeHtml(event.actorName)}</strong> نقش یا دسترسی‌های شما را در فضای کاری <strong>${escapeHtml(event.workspaceName)}</strong> به <strong>${escapeHtml(roleLabel)}</strong> به‌روزرسانی کرد.</p>`
        : `<p style="margin:0;"><strong>${escapeHtml(event.actorName)}</strong> updated your role or permissions in <strong>${escapeHtml(event.workspaceName)}</strong> to <strong>${escapeHtml(roleLabel)}</strong>.</p>`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "ورود به فضای کاری" : "Open Workspace",
          ctaUrl: event.workspaceUrl,
        }),
        text: `${heading}: ${roleLabel}\n${event.workspaceUrl}`,
      };
    }

    case "member_removed": {
      const subject = isFa
        ? `پایان عضویت در فضای کاری «${event.workspaceName}» — Cadence`
        : `Workspace access removed: ${event.workspaceName} — Cadence`;
      const heading = isFa ? "دسترسی شما به فضای کاری پایان یافت" : "Workspace membership ended";
      const bodyHtml = isFa
        ? `<p style="margin:0;">عضویت شما در فضای کاری <strong>${escapeHtml(event.workspaceName)}</strong> توسط <strong>${escapeHtml(event.actorName)}</strong> لغو شد. در صورت نیاز می‌توانید با مدیر فضای کاری تماس بگیرید.</p>`
        : `<p style="margin:0;">Your access to <strong>${escapeHtml(event.workspaceName)}</strong> was removed by <strong>${escapeHtml(event.actorName)}</strong>. Please contact a workspace administrator if you believe this was unintentional.</p>`;

      return {
        subject,
        html: renderEmailShell({ locale, heading, bodyHtml }),
        text: heading,
      };
    }

    case "password_changed": {
      const subject = isFa
        ? "هشدار امنیتی: رمز عبور حساب Cadence شما تغییر کرد"
        : "Security alert: Your Cadence password was changed";
      const heading = isFa ? "رمز عبور حساب شما تغییر کرد" : "Your account password was changed";
      const bodyHtml = isFa
        ? `<p style="margin:0;">سلام <strong>${escapeHtml(event.recipientName)}</strong>، رمز عبور حساب Cadence شما با موفقیت تغییر کرد و تمام نشست‌های دیگر از حساب خارج شدند. اگر این تغییر توسط شما انجام نشده است، فوراً رمز عبور خود را بازیابی کنید.</p>`
        : `<p style="margin:0;">Hi <strong>${escapeHtml(event.recipientName)}</strong>, your Cadence account password was just changed and all other active sessions were signed out. If you did not make this change, please reset your password immediately.</p>`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "ورود به حساب" : "Sign In to Cadence",
          ctaUrl: event.loginUrl,
        }),
        text: `${heading}\n${event.loginUrl}`,
      };
    }

    case "password_reset": {
      const minutes = event.expiresInMinutes ?? 30;
      const subject = isFa
        ? "لینک بازیابی رمز عبور حساب Cadence"
        : "Reset your Cadence password";
      const heading = isFa ? "درخواست بازیابی رمز عبور" : "Reset your password";
      const bodyHtml = isFa
        ? `<p style="margin:0;">سلام <strong>${escapeHtml(event.recipientName)}</strong>، درخواستی برای بازیابی رمز عبور حساب Cadence شما ثبت شده است. برای تعیین رمز عبور جدید روی دکمه زیر کلیک کنید. اگر شما این درخواست را ثبت نکرده‌اید، این ایمیل را نادیده بگیرید.</p>`
        : `<p style="margin:0;">Hi <strong>${escapeHtml(event.recipientName)}</strong>, we received a request to reset your Cadence password. Click the button below to choose a new password. If you did not request this, you can safely ignore this email.</p>`;
      const footerNote = isFa
        ? `این لینک یک‌بارمصرف تا ${minutes} دقیقه آینده معتبر است.`
        : `This single-use link expires in ${minutes} minutes.`;

      return {
        subject,
        html: renderEmailShell({
          locale,
          heading,
          bodyHtml,
          ctaLabel: isFa ? "تعیین رمز عبور جدید" : "Reset Password",
          ctaUrl: event.resetUrl,
          footerNote,
        }),
        text: `${heading}\n${event.resetUrl}`,
      };
    }
  }
}
