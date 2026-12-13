"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { ApiClientError } from "@/lib/http/api-client";

export type ToastMessageKey =
  | "profileUpdated"
  | "profileUpdateFailed"
  | "avatarUpdated"
  | "avatarRemoved"
  | "avatarInvalidType"
  | "avatarTooLarge"
  | "workspaceUpdated"
  | "workspaceUpdateFailed"
  | "workspaceCreated"
  | "workspaceArchived"
  | "workspaceArchiveFailed"
  | "passwordUpdated"
  | "passwordUpdateFailed"
  | "passwordResetSuccess"
  | "passwordResetFailed"
  | "signedOutOtherDevices"
  | "signOutOtherDevicesFailed"
  | "sessionRevoked"
  | "accountDisconnected"
  | "accountDisconnectFailed"
  | "paletteApplied"
  | "memberUpdated"
  | "memberUpdateFailed"
  | "memberRemoved"
  | "memberRemoveFailed"
  | "inviteSentEmail"
  | "inviteLinkCreated"
  | "inviteSendFailed"
  | "inviteRevoked"
  | "inviteRevokeFailed"
  | "inviteLinkCopied"
  | "inviteAccepted"
  | "inviteAcceptFailed"
  | "projectCreated"
  | "projectCreateFailed"
  | "projectNameTooShort"
  | "projectDeleted"
  | "projectDeleteFailed"
  | "taskCreated"
  | "taskCreateFailed"
  | "taskUpdated"
  | "taskUpdateFailed"
  | "taskDeleted"
  | "taskDeleteFailed"
  | "taskMoved"
  | "taskSubmittedApproval"
  | "taskMoveFailed"
  | "taskApproved"
  | "taskChangesRequested"
  | "taskApprovalFailed"
  | "taskLoadFailed"
  | "subtaskUpdated"
  | "commentPosted"
  | "commentPostFailed"
  | "notificationsAllRead"
  | "notificationsUpdateFailed"
  | "loginSuccess"
  | "loginInvalidCredentials"
  | "registerSuccess"
  | "registerFailed"
  | "demoLoginSuccess"
  | "demoLoginFailed"
  | "oauthStartFailed"
  | "oauthNotConfigured"
  | "forgotPasswordSent"
  | "exportSuccess"
  | "exportFailed"
  | "rateLimited"
  | "genericError";

const API_ERROR_CODE_MAP: Record<string, string> = {
  UNAUTHORIZED: "apiUnauthorized",
  TOKEN_EXPIRED: "apiSessionExpired",
  SESSION_EXPIRED: "apiSessionExpired",
  SESSION_REVOKED: "apiSessionExpired",
  REFRESH_TOKEN_EXPIRED: "apiSessionExpired",
  FORBIDDEN: "apiForbidden",
  OWNER_PROTECTED: "apiForbidden",
  LAST_OWNER_PROTECTED: "apiForbidden",
  TENANT_ACCESS_DENIED: "apiForbidden",
  INVALID_PASSWORD: "apiInvalidPassword",
  EMAIL_EXISTS: "apiEmailExists",
  EMAIL_ALREADY_EXISTS: "apiEmailExists",
  DUPLICATE_RECORD: "apiConflict",
  RATE_LIMITED: "apiRateLimited",
  INVITE_EXPIRED: "apiInviteExpired",
  INVITATION_EXPIRED: "apiInviteExpired",
  INVITE_NOT_FOUND: "apiInviteNotFound",
  INVITATION_UNAVAILABLE: "apiInviteNotFound",
  INVITATION_ALREADY_EXISTS: "apiInviteAlreadyExists",
  ALREADY_MEMBER: "apiAlreadyMember",
  INVALID_TOKEN: "apiInviteNotFound",
  EMAIL_MISMATCH: "apiEmailMismatch",
  APPROVAL_REQUIRED: "apiApprovalRequired",
  MANAGER_APPROVAL_REQUIRED: "apiApprovalRequired",
  APPROVAL_QUEUE_FORBIDDEN: "apiApprovalQueueForbidden",
  CONFLICT: "apiConflict",
  VERSION_CONFLICT: "apiConflict",
  VALIDATION_ERROR: "apiValidationError",
  NOT_FOUND: "apiNotFound",
  OAUTH_NOT_CONFIGURED: "apiOAuthUnavailable",
  OAUTH_EMAIL_REQUIRED: "apiOAuthEmailRequired",
  OAUTH_EMAIL_UNVERIFIED: "apiOAuthEmailUnverified",
  OAUTH_ACCOUNT_ALREADY_LINKED: "apiOAuthAlreadyLinked",
  LAST_AUTH_METHOD: "apiLastAuthMethod",
  RESET_TOKEN_INVALID: "apiResetTokenInvalid",
};

type TranslationValues = Record<string, string | number | Date>;

/**
 * Centralized typed notification service.
 * Memoized return object guarantees referential stability so consumers can safely
 * reference `notify` without triggering unnecessary React effect re-runs.
 */
export function useNotify() {
  const tToasts = useTranslations("toasts");
  const tErrors = useTranslations("errors");

  const success = useCallback(
    (key: ToastMessageKey, values?: TranslationValues) => {
      toast.success(tToasts(key, values));
    },
    [tToasts]
  );

  const info = useCallback(
    (key: ToastMessageKey, values?: TranslationValues) => {
      toast.info(tToasts(key, values));
    },
    [tToasts]
  );

  const warning = useCallback(
    (key: ToastMessageKey, values?: TranslationValues) => {
      toast.warning(tToasts(key, values));
    },
    [tToasts]
  );

  const error = useCallback(
    (key: ToastMessageKey, values?: TranslationValues) => {
      toast.error(tToasts(key, values));
    },
    [tToasts]
  );

  const apiError = useCallback(
    (err: unknown, fallbackKey: ToastMessageKey = "genericError") => {
      let code: string | undefined;
      if (err instanceof ApiClientError) {
        code = err.code;
      } else if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        typeof (err as { code?: unknown }).code === "string"
      ) {
        code = (err as { code: string }).code;
      }

      if (code && API_ERROR_CODE_MAP[code]) {
        toast.error(tErrors(API_ERROR_CODE_MAP[code]!));
        return;
      }

      toast.error(tToasts(fallbackKey));
    },
    [tErrors, tToasts]
  );

  return useMemo(
    () => ({ success, info, warning, error, apiError }),
    [success, info, warning, error, apiError]
  );
}
