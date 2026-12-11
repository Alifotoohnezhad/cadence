import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { WorkspaceRole } from "@/types/domain";

export interface WorkspaceSummaryItem {
  id: string;
  name: string;
  slug: string;
  role: WorkspaceRole;
}

export interface WorkspaceState {
  activeId: string | null;
  activeSlug: string;
  activeName: string;
  userRole: WorkspaceRole;
  workspaces: WorkspaceSummaryItem[];
  pendingApprovalsCount: number;
  unreadNotificationsCount: number;
  hydrated: boolean;
}

const initialState: WorkspaceState = {
  activeId: null,
  activeSlug: "",
  activeName: "",
  userRole: "member",
  workspaces: [],
  pendingApprovalsCount: 0,
  unreadNotificationsCount: 0,
  hydrated: false,
};

export interface HydrateWorkspacePayload {
  activeId: string;
  activeSlug: string;
  activeName: string;
  userRole: WorkspaceRole;
  workspaces: WorkspaceSummaryItem[];
  pendingApprovalsCount: number;
  unreadNotificationsCount: number;
}

const workspaceSlice = createSlice({
  name: "workspace",
  initialState,
  reducers: {
    hydrateWorkspace(state, action: PayloadAction<HydrateWorkspacePayload>) {
      state.activeId = action.payload.activeId;
      state.activeSlug = action.payload.activeSlug;
      state.activeName = action.payload.activeName;
      state.userRole = action.payload.userRole;
      state.workspaces = action.payload.workspaces;
      state.pendingApprovalsCount = Math.max(0, action.payload.pendingApprovalsCount);
      state.unreadNotificationsCount = Math.max(0, action.payload.unreadNotificationsCount);
      state.hydrated = true;
    },
    patchActiveWorkspaceName(state, action: PayloadAction<{ workspaceId: string; name: string }>) {
      if (state.activeId === action.payload.workspaceId) {
        state.activeName = action.payload.name;
      }
      state.workspaces = state.workspaces.map((ws) =>
        ws.id === action.payload.workspaceId ? { ...ws, name: action.payload.name } : ws
      );
    },
    adjustPendingApprovals(state, action: PayloadAction<number>) {
      state.pendingApprovalsCount = Math.max(0, state.pendingApprovalsCount + action.payload);
    },
    setPendingApprovalsCount(state, action: PayloadAction<number>) {
      state.pendingApprovalsCount = Math.max(0, action.payload);
    },
    adjustUnreadNotifications(state, action: PayloadAction<number>) {
      state.unreadNotificationsCount = Math.max(0, state.unreadNotificationsCount + action.payload);
    },
    setUnreadNotificationsCount(state, action: PayloadAction<number>) {
      state.unreadNotificationsCount = Math.max(0, action.payload);
    },
    clearWorkspace() {
      return initialState;
    },
  },
});

export const {
  hydrateWorkspace,
  patchActiveWorkspaceName,
  adjustPendingApprovals,
  setPendingApprovalsCount,
  adjustUnreadNotifications,
  setUnreadNotificationsCount,
  clearWorkspace,
} = workspaceSlice.actions;

export const workspaceReducer = workspaceSlice.reducer;
