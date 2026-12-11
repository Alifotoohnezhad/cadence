import { describe, expect, it } from "vitest";
import { makeStore } from "@/store/store";
import { clearUser, hydrateUser, patchUserProfile } from "@/store/slices/user.slice";
import {
  adjustPendingApprovals,
  adjustUnreadNotifications,
  hydrateWorkspace,
  patchActiveWorkspaceName,
  setUnreadNotificationsCount,
} from "@/store/slices/workspace.slice";
import { setActivePalette, setSidebarCollapsed, toggleSidebar } from "@/store/slices/ui.slice";

describe("Redux Toolkit Store Architecture & Real-Time UI State", () => {
  it("creates isolated store instances per call (zero SSR cross-request leakage)", () => {
    const storeA = makeStore();
    const storeB = makeStore();

    storeA.dispatch(
      hydrateUser({
        id: "user-a",
        name: "Alice",
        email: "alice@cadence.app",
      })
    );

    expect(storeA.getState().user.name).toBe("Alice");
    expect(storeB.getState().user.name).toBe("");
    expect(storeB.getState().user.hydrated).toBe(false);
  });

  it("supports optimistic profile update and clean rollback on failure", () => {
    const store = makeStore();
    store.dispatch(
      hydrateUser({
        id: "user-1",
        name: "Alex Morgan",
        email: "alex@cadence.app",
        preferredLocale: "en",
        emailNotificationsEnabled: true,
      })
    );

    const snapshot = {
      name: store.getState().user.name,
      emailNotificationsEnabled: store.getState().user.emailNotificationsEnabled,
    };

    // Optimistic update immediately reflects everywhere
    store.dispatch(patchUserProfile({ name: "Ali Fotoohnezhad", emailNotificationsEnabled: false }));
    expect(store.getState().user.name).toBe("Ali Fotoohnezhad");
    expect(store.getState().user.emailNotificationsEnabled).toBe(false);

    // Rollback restores prior state cleanly
    store.dispatch(patchUserProfile(snapshot));
    expect(store.getState().user.name).toBe("Alex Morgan");
    expect(store.getState().user.emailNotificationsEnabled).toBe(true);

    store.dispatch(clearUser());
    expect(store.getState().user.hydrated).toBe(false);
  });

  it("updates workspace name and badge counters reactively and clamps at zero", () => {
    const store = makeStore();
    store.dispatch(
      hydrateWorkspace({
        activeId: "ws-1",
        activeSlug: "design-team",
        activeName: "Design Team",
        userRole: "owner",
        workspaces: [{ id: "ws-1", name: "Design Team", slug: "design-team", role: "owner" }],
        pendingApprovalsCount: 2,
        unreadNotificationsCount: 3,
      })
    );

    store.dispatch(patchActiveWorkspaceName({ workspaceId: "ws-1", name: "Product Studio" }));
    expect(store.getState().workspace.activeName).toBe("Product Studio");
    expect(store.getState().workspace.workspaces[0]?.name).toBe("Product Studio");

    store.dispatch(adjustPendingApprovals(-1));
    expect(store.getState().workspace.pendingApprovalsCount).toBe(1);
    store.dispatch(adjustPendingApprovals(-5));
    expect(store.getState().workspace.pendingApprovalsCount).toBe(0);

    store.dispatch(adjustUnreadNotifications(-1));
    expect(store.getState().workspace.unreadNotificationsCount).toBe(2);
    store.dispatch(setUnreadNotificationsCount(0));
    expect(store.getState().workspace.unreadNotificationsCount).toBe(0);
  });

  it("manages UI sidebar and palette state cleanly", () => {
    const store = makeStore();
    expect(store.getState().ui.isSidebarCollapsed).toBe(false);
    store.dispatch(toggleSidebar());
    expect(store.getState().ui.isSidebarCollapsed).toBe(true);
    store.dispatch(setSidebarCollapsed(false));
    expect(store.getState().ui.isSidebarCollapsed).toBe(false);
    store.dispatch(setActivePalette("emerald-sage"));
    expect(store.getState().ui.activePalette).toBe("emerald-sage");
  });
});
