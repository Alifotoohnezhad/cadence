import { createApi, type BaseQueryFn } from "@reduxjs/toolkit/query/react";
import { ApiClientError, apiFetch } from "@/lib/http/api-client";
import { patchUserProfile, type PatchUserProfilePayload } from "@/store/slices/user.slice";
import {
  adjustPendingApprovals,
  patchActiveWorkspaceName,
  setUnreadNotificationsCount,
} from "@/store/slices/workspace.slice";
import type { CustomRolePermissions, LocaleCode, TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

interface ApiFetchQueryArgs {
  url: string;
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
}

export interface SerializedApiError {
  status: number;
  code: string;
  message: string;
}

/**
 * Custom RTK Query baseQuery powered by `apiFetch`, preserving automatic
 * HttpOnly Access/Refresh Token deduplicated 401 rotation across all mutations.
 */
const cadenceBaseQuery: BaseQueryFn<ApiFetchQueryArgs, unknown, SerializedApiError> = async ({
  url,
  method = "GET",
  body,
}) => {
  try {
    const data = await apiFetch<unknown>(url, {
      method,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    return { data };
  } catch (err) {
    if (err instanceof ApiClientError) {
      return {
        error: {
          status: err.status,
          code: err.code,
          message: err.message,
        },
      };
    }
    return {
      error: {
        status: 500,
        code: "UNKNOWN_ERROR",
        message: err instanceof Error ? err.message : "Request failed",
      },
    };
  }
};

export interface ProfileResponse {
  user: {
    id: string;
    name: string;
    email: string;
    image: string | null;
    preferredLocale: LocaleCode;
    preferredTheme: "dark" | "light" | "system";
    emailNotificationsEnabled: boolean;
  };
}

export const cadenceApi = createApi({
  reducerPath: "cadenceApi",
  baseQuery: cadenceBaseQuery,
  tagTypes: ["Profile", "Workspace", "Projects", "Tasks", "Members", "Invitations", "Notifications"],
  endpoints: (builder) => ({
    getProfile: builder.query<ProfileResponse, void>({
      query: () => ({ url: "/api/users/me", method: "GET" }),
      providesTags: ["Profile"],
    }),

    updateProfile: builder.mutation<ProfileResponse, PatchUserProfilePayload>({
      query: (patch) => ({
        url: "/api/users/me",
        method: "PATCH",
        body: patch,
      }),
      invalidatesTags: ["Profile", "Members"],
      async onQueryStarted(patch, { dispatch, getState, queryFulfilled }) {
        const prev = (
          getState() as unknown as {
            user: {
              name: string;
              image: string | null;
              preferredLocale: LocaleCode;
              preferredTheme: "dark" | "light" | "system";
              emailNotificationsEnabled: boolean;
            };
          }
        ).user;
        const snapshot = {
          name: prev.name,
          image: prev.image,
          preferredLocale: prev.preferredLocale,
          preferredTheme: prev.preferredTheme,
          emailNotificationsEnabled: prev.emailNotificationsEnabled,
        };
        dispatch(patchUserProfile(patch));
        try {
          const { data } = await queryFulfilled;
          dispatch(
            patchUserProfile({
              name: data.user.name,
              image: data.user.image,
              preferredLocale: data.user.preferredLocale,
              preferredTheme: data.user.preferredTheme,
              emailNotificationsEnabled: data.user.emailNotificationsEnabled,
            })
          );
        } catch {
          dispatch(patchUserProfile(snapshot));
        }
      },
    }),

    changePassword: builder.mutation<
      { passwordUpdated: boolean; revokedOtherSessions: number },
      { currentPassword: string; newPassword: string }
    >({
      query: (body) => ({ url: "/api/users/me", method: "PUT", body }),
    }),

    updateWorkspace: builder.mutation<
      { workspace: { id: string; name: string; defaultInviteRole: string } },
      { workspaceId: string; name?: string; defaultInviteRole?: string }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/api/workspaces/${workspaceId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Workspace"],
      async onQueryStarted({ workspaceId, name }, { dispatch, getState, queryFulfilled }) {
        const prevName = (getState() as unknown as { workspace: { activeName: string } }).workspace
          .activeName;
        if (name) {
          dispatch(patchActiveWorkspaceName({ workspaceId, name }));
        }
        try {
          const { data } = await queryFulfilled;
          if (data.workspace?.name) {
            dispatch(patchActiveWorkspaceName({ workspaceId, name: data.workspace.name }));
          }
        } catch {
          if (name) {
            dispatch(patchActiveWorkspaceName({ workspaceId, name: prevName }));
          }
        }
      },
    }),

    archiveWorkspace: builder.mutation<{ archived: boolean }, { workspaceId: string }>({
      query: ({ workspaceId }) => ({
        url: `/api/workspaces/${workspaceId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Workspace"],
    }),

    createProject: builder.mutation<
      {
        project: {
          id: string;
          name: string;
          description: string;
          priority: TaskPriority;
          status: string;
          requireManagerApproval: boolean;
        };
      },
      {
        workspaceId: string;
        name: string;
        description?: string;
        priority: TaskPriority;
        requireManagerApproval: boolean;
      }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/api/workspaces/${workspaceId}/projects`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Projects"],
    }),

    deleteProject: builder.mutation<{ deleted: boolean }, { workspaceId: string; projectId: string }>({
      query: ({ workspaceId, projectId }) => ({
        url: `/api/workspaces/${workspaceId}/projects/${projectId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Projects", "Tasks"],
    }),

    createTask: builder.mutation<
      { task: { id: string; title: string; status: TaskStatus; priority: TaskPriority; position: number } },
      {
        workspaceId: string;
        projectId: string;
        title: string;
        description?: string;
        status?: TaskStatus;
        priority?: TaskPriority;
        dueDate?: string;
        assigneeIds?: string[];
      }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/api/workspaces/${workspaceId}/tasks`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Tasks"],
    }),

    moveTask: builder.mutation<
      { task: { id: string; status: TaskStatus; position: number }; routedToApproval: boolean },
      {
        workspaceId: string;
        taskId: string;
        status: TaskStatus;
        position: number;
        previousStatus?: TaskStatus;
      }
    >({
      query: ({ workspaceId, taskId, status, position }) => ({
        url: `/api/workspaces/${workspaceId}/tasks/${taskId}/move`,
        method: "PATCH",
        body: { status, position },
      }),
      invalidatesTags: ["Tasks"],
      async onQueryStarted({ previousStatus }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          if (data.task.status === "pending_approval" && previousStatus !== "pending_approval") {
            dispatch(adjustPendingApprovals(1));
          } else if (previousStatus === "pending_approval" && data.task.status !== "pending_approval") {
            dispatch(adjustPendingApprovals(-1));
          }
        } catch {
          // Handled by caller rollback
        }
      },
    }),

    decideTaskApproval: builder.mutation<
      { task: { id: string; status: TaskStatus } },
      {
        workspaceId: string;
        taskId: string;
        decision: "approve" | "request_changes";
        reason?: string;
      }
    >({
      query: ({ workspaceId, taskId, decision, reason }) => ({
        url: `/api/workspaces/${workspaceId}/tasks/${taskId}/approval`,
        method: "POST",
        body: { decision, ...(reason ? { reason } : {}) },
      }),
      invalidatesTags: ["Tasks"],
      async onQueryStarted(_arg, { dispatch, queryFulfilled }) {
        dispatch(adjustPendingApprovals(-1));
        try {
          await queryFulfilled;
        } catch {
          dispatch(adjustPendingApprovals(1));
        }
      },
    }),

    updateMember: builder.mutation<
      { member: { role: WorkspaceRole; customPermissions: CustomRolePermissions } },
      {
        workspaceId: string;
        membershipId: string;
        role?: Exclude<WorkspaceRole, "owner">;
        customPermissions?: CustomRolePermissions;
      }
    >({
      query: ({ workspaceId, membershipId, ...body }) => ({
        url: `/api/workspaces/${workspaceId}/members/${membershipId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: ["Members"],
    }),

    removeMember: builder.mutation<
      { removed: boolean },
      { workspaceId: string; membershipId: string }
    >({
      query: ({ workspaceId, membershipId }) => ({
        url: `/api/workspaces/${workspaceId}/members/${membershipId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Members"],
    }),

    inviteMember: builder.mutation<
      {
        id: string;
        email: string;
        role: Exclude<WorkspaceRole, "owner">;
        expiresAt: string;
        invitePath: string;
        emailSent?: boolean;
      },
      {
        workspaceId: string;
        email: string;
        role: Exclude<WorkspaceRole, "owner">;
        customPermissions?: CustomRolePermissions;
      }
    >({
      query: ({ workspaceId, ...body }) => ({
        url: `/api/workspaces/${workspaceId}/invitations`,
        method: "POST",
        body,
      }),
      invalidatesTags: ["Invitations"],
    }),

    revokeInvitation: builder.mutation<
      { revoked: boolean },
      { workspaceId: string; invitationId: string }
    >({
      query: ({ workspaceId, invitationId }) => ({
        url: `/api/workspaces/${workspaceId}/invitations/${invitationId}`,
        method: "DELETE",
      }),
      invalidatesTags: ["Invitations"],
    }),

    markNotificationsRead: builder.mutation<
      { updated: boolean },
      { workspaceId: string; notificationId?: string; markAll?: boolean; nextUnreadCount?: number }
    >({
      query: ({ workspaceId, notificationId, markAll }) => ({
        url: `/api/workspaces/${workspaceId}/notifications`,
        method: "PATCH",
        body: markAll ? { markAll: true } : { notificationId },
      }),
      invalidatesTags: ["Notifications"],
      async onQueryStarted({ nextUnreadCount }, { dispatch, getState, queryFulfilled }) {
        const prev = (
          getState() as unknown as { workspace: { unreadNotificationsCount: number } }
        ).workspace.unreadNotificationsCount;
        if (nextUnreadCount !== undefined) {
          dispatch(setUnreadNotificationsCount(nextUnreadCount));
        }
        try {
          await queryFulfilled;
        } catch {
          dispatch(setUnreadNotificationsCount(prev));
        }
      },
    }),
  }),
});

export const {
  useGetProfileQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useUpdateWorkspaceMutation,
  useArchiveWorkspaceMutation,
  useCreateProjectMutation,
  useDeleteProjectMutation,
  useCreateTaskMutation,
  useMoveTaskMutation,
  useDecideTaskApprovalMutation,
  useUpdateMemberMutation,
  useRemoveMemberMutation,
  useInviteMemberMutation,
  useRevokeInvitationMutation,
  useMarkNotificationsReadMutation,
} = cadenceApi;
