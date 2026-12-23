"use client";

import React, { useMemo, useState } from "react";
import { ArrowLeft, CheckSquare, Eye, EyeOff, Loader2, Pencil, Plus, Shield, ShieldAlert, Trash2, UserCheck, UserCog, UserX, Users } from "lucide-react";
import LiquidInkHeading from "@/components/LiquidInkHeading";
import {
  AdminRole,
  AdminUser,
  CMSModulePermission,
  DEFAULT_ROLE_PERMISSIONS,
  MODULE_METADATA,
  getUserPermissions,
  useCMS,
} from "@/context/CMSContext";
import { uploadWithLosslessCompression } from "@/lib/clientCompression";
import { AdminBulkBar, AdminExpandableSearch, AdminSelect, AdminViewsBar } from "../components/AdminPolish";
import { TrashSection } from "./TrashManager";

type Notify = (msg: string) => void;
type UserView = "all" | "super" | "staff" | "security" | "trash";

interface UserEditorState {
  id: string | null;
  name: string;
  username: string;
  email: string;
  role: AdminRole;
  designation: string;
  status: AdminUser["status"];
  avatarUrl: string;
  password: string;
  permissions: CMSModulePermission[];
}

function formatShortAccess(u: AdminUser): { primary: string; secondary?: string } {
  if (u.role === "Super Admin") return { primary: "Full access" };
  const perms = getUserPermissions(u);
  const labels = perms
    .map((id) => MODULE_METADATA.find((m) => m.id === id)?.label || id)
    .slice(0, 2);
  const rest = perms.length - labels.length;
  return {
    primary: `${perms.length} ${perms.length === 1 ? "module" : "modules"}`,
    secondary: labels.length > 0 ? `${labels.join(", ")}${rest > 0 ? ` +${rest}` : ""}` : undefined,
  };
}

export function UsersManager({ notify }: { notify: Notify }) {
  const cms = useCMS();

  const [view, setView] = useState<UserView>("all");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const [secQ, setSecQ] = useState("");
  const [secStatus, setSecStatus] = useState<string>("all");

  const [editor, setEditor] = useState<UserEditorState | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUser | null>(null);
  const [confirmBulkTrash, setConfirmBulkTrash] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  const trashCount = cms.trash.filter((t) => t.entityType === "user").length;
  const superCount = cms.users.filter((u) => u.role === "Super Admin").length;
  const staffCount = cms.users.length - superCount;

  const openEditor = (u?: AdminUser) => {
    setShowPassword(false);
    if (u) {
      setEditor({
        id: u.id,
        name: u.name,
        username: u.username || u.email.split("@")[0],
        email: u.email,
        role: u.role,
        designation: u.designation || "",
        status: u.status,
        avatarUrl: u.avatarUrl || "",
        password: "",
        permissions: getUserPermissions(u),
      });
    } else {
      setEditor({
        id: null,
        name: "",
        username: "",
        email: "",
        role: "Tournament Director",
        designation: "",
        status: "Active",
        avatarUrl: "",
        password: "",
        permissions: DEFAULT_ROLE_PERMISSIONS["Tournament Director"],
      });
    }
  };

  const filteredUsers = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = cms.users.filter((u) => {
      if (view === "super" && u.role !== "Super Admin") return false;
      if (view === "staff" && u.role === "Super Admin") return false;
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (statusFilter !== "all") {
        const isSuspended = u.status === "Inactive";
        const isOnline = !isSuspended && (u.id === cms.currentUser.id || Boolean(u.isOnline));
        if (statusFilter === "online" && !isOnline) return false;
        if (statusFilter === "offline" && (isSuspended || isOnline)) return false;
        if (statusFilter === "suspended" && !isSuspended) return false;
      }
      if (!query) return true;
      return (
        u.name.toLowerCase().includes(query) ||
        (u.username || "").toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query) ||
        (u.designation || "").toLowerCase().includes(query)
      );
    });

    const getRank = (u: AdminUser) => {
      if (u.status === "Inactive") return 2;
      if (u.id === cms.currentUser.id) return 0;
      if (u.isOnline) return 1;
      return 2 - 0.5; // Active offline users (rank 1.5) above suspended (rank 2)
    };

    return [...list].sort((a, b) => {
      const ra = getRank(a);
      const rb = getRank(b);
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name);
    });
  }, [cms.users, cms.currentUser.id, view, roleFilter, statusFilter, q]);

  const filteredLogs = useMemo(() => {
    const query = secQ.trim().toLowerCase();
    return cms.securityLogs.filter((log) => {
      if (secStatus !== "all" && log.status !== secStatus) return false;
      if (!query) return true;
      return (
        log.event.toLowerCase().includes(query) ||
        log.ipAddress.toLowerCase().includes(query) ||
        log.targetUser.toLowerCase().includes(query) ||
        log.details.toLowerCase().includes(query)
      );
    });
  }, [cms.securityLogs, secQ, secStatus]);

  const warningsAndBlocks = cms.securityLogs.filter(
    (l) => l.status === "WARNING" || l.status === "BLOCKED"
  ).length;

  const handleAvatarUpload = async (file: File | null | undefined) => {
    if (!file || !editor) return;
    setIsUploadingAvatar(true);
    try {
      const res = await uploadWithLosslessCompression(file, "banners");
      if (res.success && res.url) {
        setEditor((prev) => (prev ? { ...prev, avatarUrl: res.url! } : prev));
        notify("Profile photo uploaded.");
      } else {
        notify(res.error || "Could not upload photo.");
      }
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!editor) return;

    const cleanName = editor.name.trim();
    const cleanEmail = editor.email.trim();
    if (!cleanName || !cleanEmail) {
      notify("Name and email are required.");
      return;
    }
    if (!editor.id && editor.password.trim().length < 6) {
      notify("Password must be at least 6 characters.");
      return;
    }
    if (editor.id && editor.password.trim() && editor.password.trim().length < 6) {
      notify("New password must be at least 6 characters.");
      return;
    }

    const cleanUsername =
      editor.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, "") ||
      cleanEmail.split("@")[0].toLowerCase().replace(/[^a-z0-9_]/g, "");

    const resolvedPerms =
      editor.role === "Super Admin"
        ? DEFAULT_ROLE_PERMISSIONS["Super Admin"]
        : editor.permissions.length > 0
        ? editor.permissions
        : DEFAULT_ROLE_PERMISSIONS[editor.role];

    const payload: Partial<AdminUser> & { password?: string } = {
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      role: editor.role,
      designation: editor.designation.trim() || editor.role,
      status: editor.status,
      avatarUrl: editor.avatarUrl,
      permissions: resolvedPerms,
      lastLogin: editor.id
        ? cms.users.find((u) => u.id === editor.id)?.lastLogin || "Active"
        : "Never",
    };

    if (editor.password.trim()) {
      payload.password = editor.password.trim();
    }

    setIsSaving(true);
    try {
      const res = editor.id
        ? await cms.updateUser(editor.id, payload)
        : await cms.addUser(payload as Omit<AdminUser, "id" | "createdAt">);

      if (!res.success) {
        notify(res.error || "Could not save user.");
        return;
      }

      cms.addSecurityLog({
        event: "USER_CREATED",
        ipAddress: "server-verified",
        targetUser: cleanEmail,
        status: "SECURE",
        details: editor.id
          ? `Updated ${cleanName} (${editor.role})`
          : `Created ${cleanName} (${editor.role})`,
      });
      notify(editor.id ? "User updated." : "User created.");
      setEditor(null);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (u: AdminUser) => {
    if (u.id === cms.currentUser.id) {
      notify("You cannot suspend your own account.");
      return;
    }
    const nextStatus: AdminUser["status"] = u.status === "Active" ? "Inactive" : "Active";
    setBusyUserId(u.id);
    try {
      const res = await cms.updateUser(u.id, { status: nextStatus });
      if (res.success) {
        notify(`${u.name} ${nextStatus === "Active" ? "activated" : "suspended"}.`);
      } else {
        notify(res.error || "Could not update status.");
      }
    } finally {
      setBusyUserId(null);
    }
  };

  const executeDeleteUser = async (u: AdminUser) => {
    if (u.id === cms.currentUser.id) {
      notify("You cannot delete your own account.");
      return;
    }
    if (cms.users.length <= 1) {
      notify("At least one administrator account must remain.");
      return;
    }
    setBusyUserId(u.id);
    try {
      const res = await cms.deleteUser(u.id);
      if (res.success) {
        cms.addSecurityLog({
          event: "USER_CREATED",
          ipAddress: "server-verified",
          targetUser: u.email,
          status: "WARNING",
          details: `Moved "${u.name}" to Trash`,
        });
        notify(`Moved "${u.name}" to Trash.`);
        if (editor?.id === u.id) setEditor(null);
      } else {
        notify(res.error || "Could not delete user.");
      }
    } finally {
      setBusyUserId(null);
      setConfirmDeleteUser(null);
    }
  };

  // FULL-PAGE 2-COLUMN USER EDITOR
  if (editor) {
    const editingSelf = editor.id === cms.currentUser.id;
    const existingRecord = editor.id ? cms.users.find((u) => u.id === editor.id) : undefined;
    const isSuper = editor.role === "Super Admin";

    return (
      <form onSubmit={handleSave} className="wp-wrap">
        <div className="wp-head">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="wp-btn"
              onClick={() => setEditor(null)}
            >
              <ArrowLeft className="w-3.5 h-3.5" strokeWidth={1.6} />
              <span>Back</span>
            </button>
            <LiquidInkHeading
              as="h1"
              text={editor.id ? "Edit User" : "Add User"}
              segments={editor.id ? ["Edit", "User"] : ["Add", "User"]}
              className="wp-h1"
              delayMs={40}
              staggerMs={110}
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="wp-btn" onClick={() => setEditor(null)}>
              Cancel
            </button>
            <button type="submit" className="wp-btn wp-btn-primary" disabled={isSaving}>
              {isSaving ? "Saving…" : editor.id ? "Save Changes" : "Create User"}
            </button>
          </div>
        </div>

        <div className="wp-edit">
          <div className="wp-edit-main">
            {/* ACCOUNT */}
            <section className="wp-box">
              <h2 className="wp-box-head">Account</h2>
              <div className="wp-box-body space-y-3">
                <label className="wp-field">
                  <span className="wp-label">Full Name *</span>
                  <input
                    type="text"
                    required
                    value={editor.name}
                    onChange={(e) => setEditor({ ...editor, name: e.target.value })}
                    placeholder="e.g. Zaman Apple"
                  />
                </label>

                <div className="wp-grid">
                  <label className="wp-field">
                    <span className="wp-label">Username *</span>
                    <input
                      type="text"
                      required
                      value={editor.username}
                      onChange={(e) =>
                        setEditor({
                          ...editor,
                          username: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""),
                        })
                      }
                      placeholder="e.g. zaman"
                      className="font-mono"
                    />
                  </label>
                  <label className="wp-field">
                    <span className="wp-label">Email *</span>
                    <input
                      type="email"
                      required
                      value={editor.email}
                      onChange={(e) => setEditor({ ...editor, email: e.target.value })}
                      placeholder="user@bddebaterssociety.org"
                    />
                  </label>
                </div>

                <label className="wp-field">
                  <span className="wp-label">Designation</span>
                  <input
                    type="text"
                    value={editor.designation}
                    onChange={(e) => setEditor({ ...editor, designation: e.target.value })}
                    placeholder="e.g. Tournament Director"
                  />
                </label>
              </div>
            </section>

            {/* PASSWORD */}
            <section className="wp-box">
              <h2 className="wp-box-head">Password</h2>
              <div className="wp-box-body">
                <div className="wp-field">
                  <span className="wp-label">
                    {editor.id ? "New Password (optional)" : "Password *"}
                  </span>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required={!editor.id}
                      value={editor.password}
                      onChange={(e) => setEditor({ ...editor, password: e.target.value })}
                      placeholder={editor.id ? "Leave blank to keep current" : "Minimum 6 characters"}
                      className="pr-10 font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--wp-muted)] hover:text-[var(--wp-text)] p-1"
                    >
                      {showPassword ? (
                        <EyeOff className="w-3.5 h-3.5" strokeWidth={1.6} />
                      ) : (
                        <Eye className="w-3.5 h-3.5" strokeWidth={1.6} />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* PERMISSIONS */}
            <section className="wp-box">
              <div className="wp-box-head flex items-center justify-between gap-2 flex-wrap">
                <span>
                  Permissions{" "}
                  {!isSuper && (
                    <span className="text-[var(--wp-muted)] font-normal">
                      ({editor.permissions.length} / {MODULE_METADATA.length})
                    </span>
                  )}
                </span>
                {!isSuper && (
                  <div className="flex items-center gap-3 text-xs font-medium">
                    <button
                      type="button"
                      className="wp-link"
                      onClick={() =>
                        setEditor({
                          ...editor,
                          permissions: MODULE_METADATA.map((m) => m.id),
                        })
                      }
                    >
                      Select all
                    </button>
                    <button
                      type="button"
                      className="wp-link"
                      onClick={() =>
                        setEditor({
                          ...editor,
                          permissions: DEFAULT_ROLE_PERMISSIONS[editor.role],
                        })
                      }
                    >
                      Role defaults
                    </button>
                    <button
                      type="button"
                      className="wp-link wp-danger"
                      onClick={() => setEditor({ ...editor, permissions: [] })}
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
              <div className="wp-box-body">
                {isSuper ? (
                  <p className="text-xs text-[var(--wp-muted)]">
                    Full access to all modules and user management.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {MODULE_METADATA.map((mod) => {
                      const checked = editor.permissions.includes(mod.id);
                      return (
                        <label
                          key={mod.id}
                          className={`p-2.5 rounded-xl border transition cursor-pointer flex items-start gap-2.5 ${
                            checked
                              ? "border-[var(--wp-accent)] bg-[var(--wp-accent-soft)]"
                              : "border-[var(--wp-line)] bg-[var(--wp-card)] hover:border-[var(--wp-line-strong)]"
                          }`}
                        >
                          <input
                            type="checkbox"
                            className="wpa-checkbox mt-0.5 shrink-0"
                            checked={checked}
                            onChange={(e) => {
                              const next = e.target.checked
                                ? [...editor.permissions, mod.id]
                                : editor.permissions.filter((m) => m !== mod.id);
                              setEditor({ ...editor, permissions: next });
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[var(--wp-text)] leading-tight">
                              {mod.label}
                            </div>
                            <div className="text-[11px] text-[var(--wp-muted)] truncate mt-0.5">
                              {mod.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="wp-edit-side">
            {/* ROLE & STATUS */}
            <section className="wp-box">
              <h2 className="wp-box-head">Role &amp; Status</h2>
              <div className="wp-box-body space-y-3">
                <div className="wp-field">
                  <span className="wp-label">Role</span>
                  <AdminSelect
                    ariaLabel="Role"
                    value={editor.role}
                    onChange={(v) => {
                      const nextRole = v as AdminRole;
                      setEditor({
                        ...editor,
                        role: nextRole,
                        permissions: DEFAULT_ROLE_PERMISSIONS[nextRole],
                      });
                    }}
                    options={[
                      { value: "Super Admin", label: "Super Admin" },
                      { value: "Tournament Director", label: "Tournament Director" },
                      { value: "Notices Editor", label: "Notices Editor" },
                      { value: "Adjudication Core", label: "Adjudication Core" },
                    ]}
                    className="w-full"
                  />
                </div>

                <div className="wp-field">
                  <span className="wp-label">Status</span>
                  <AdminSelect
                    ariaLabel="Status"
                    value={editor.status}
                    onChange={(v) => setEditor({ ...editor, status: v as AdminUser["status"] })}
                    options={[
                      { value: "Active", label: "Active" },
                      { value: "Inactive", label: "Inactive" },
                    ]}
                    className="w-full"
                  />
                </div>
              </div>
            </section>

            {/* AVATAR */}
            <section className="wp-box">
              <h2 className="wp-box-head">Avatar</h2>
              <div className="wp-box-body flex items-center gap-3">
                {editor.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={editor.avatarUrl}
                    alt={editor.name || "User"}
                    className="w-12 h-12 rounded-full object-cover border border-[var(--wp-line-strong)] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-[var(--wp-accent-soft)] text-[var(--wp-accent)] font-bold flex items-center justify-center text-sm border border-[var(--wp-line)] shrink-0">
                    {(editor.name || "U").slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="flex items-center gap-2 flex-wrap">
                  <label className={`wp-btn !min-h-[32px] !px-3 text-xs cursor-pointer ${isUploadingAvatar ? "is-busy" : ""}`}>
                    <span>{isUploadingAvatar ? "Uploading…" : editor.avatarUrl ? "Change" : "Upload"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isUploadingAvatar}
                      hidden
                      onChange={(e) => {
                        void handleAvatarUpload(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {editor.avatarUrl && (
                    <button
                      type="button"
                      className="wp-link wp-danger text-xs"
                      onClick={() => setEditor({ ...editor, avatarUrl: "" })}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* ACCOUNT INFO */}
            {existingRecord && (
              <section className="wp-box">
                <h2 className="wp-box-head">Details</h2>
                <div className="wp-box-body space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--wp-muted)]">Created</span>
                    <span className="font-mono text-[var(--wp-text)]">{existingRecord.createdAt || "—"}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[var(--wp-muted)]">Last Login</span>
                    <span className="text-[var(--wp-text)]">{existingRecord.lastLogin || "Never"}</span>
                  </div>
                  {!editingSelf && cms.users.length > 1 && (
                    <div className="pt-2 border-t border-[var(--wp-line-soft)]">
                      <button
                        type="button"
                        className="wp-link wp-danger"
                        onClick={() => setConfirmDeleteUser(existingRecord)}
                      >
                        Move to Trash
                      </button>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>
        </div>

        <div className="wp-stickybar">
          <button type="button" className="wp-btn" onClick={() => setEditor(null)}>
            Cancel
          </button>
          <button type="submit" className="wp-btn wp-btn-primary" disabled={isSaving}>
            {isSaving ? "Saving…" : editor.id ? "Save Changes" : "Create User"}
          </button>
        </div>
      </form>
    );
  }

  const selectableIds = filteredUsers
    .filter((u) => u.id !== cms.currentUser.id)
    .map((u) => u.id);
  const allSelected =
    selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id));

  return (
    <div className="wp-wrap">
      <div className="wp-head">
        <LiquidInkHeading
          as="h1"
          text="Users"
          className="wp-h1"
          delayMs={40}
          staggerMs={110}
        />
        {view !== "security" && view !== "trash" && (
          <button
            type="button"
            className="wp-btn wp-btn-primary"
            onClick={() => openEditor()}
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Add User</span>
          </button>
        )}
      </div>

      <AdminViewsBar
        variant="pill"
        current={view}
        onChange={(v) => {
          setView(v as UserView);
          setSelectedIds([]);
        }}
        views={[
          { id: "all", label: "All", count: cms.users.length, icon: Users },
          { id: "super", label: "Super Admin", count: superCount, icon: Shield },
          { id: "staff", label: "Staff", count: staffCount, icon: UserCog },
          { id: "security", label: "Security Log", count: cms.securityLogs.length, icon: ShieldAlert },
          { id: "trash", label: "Trash", count: trashCount, icon: Trash2 },
        ]}
      />

      {view === "trash" ? (
        <div key="users-trash" className="wpa-subview-enter">
          <TrashSection entityType="user" notify={notify} />
        </div>
      ) : view === "security" ? (
        <div key="users-security" className="wpa-subview-enter space-y-4">
          <div className="wp-kpi-strip" role="region" aria-label="Security summary">
            <div className="wp-kpi-cell">
              <span className="wp-kpi-num">5 / 15m</span>
              <span className="wp-kpi-label">Lockout Policy</span>
            </div>
            <div className="wp-kpi-cell">
              <span className="wp-kpi-num">{cms.securityLogs.length}</span>
              <span className="wp-kpi-label">Recorded Events</span>
            </div>
            <div className="wp-kpi-cell">
              <span className="wp-kpi-num">{warningsAndBlocks}</span>
              <span className="wp-kpi-label">Warnings &amp; Blocks</span>
            </div>
          </div>

          <div className="wp-toolbar">
            <span className="wp-count">
              {filteredLogs.length} {filteredLogs.length === 1 ? "event" : "events"}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <AdminSelect
                ariaLabel="Filter by security status"
                value={secStatus}
                onChange={setSecStatus}
                options={[
                  { value: "all", label: "All Status" },
                  { value: "SECURE", label: "Secure" },
                  { value: "WARNING", label: "Warning" },
                  { value: "BLOCKED", label: "Blocked" },
                ]}
              />
              <AdminExpandableSearch
                ariaLabel="Search security logs"
                value={secQ}
                onChange={setSecQ}
              />
              {cms.securityLogs.length > 0 && (
                confirmClearLogs ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      className="wp-btn !bg-rose-600 !text-white !border-rose-700"
                      onClick={() => {
                        cms.clearSecurityLogs();
                        setConfirmClearLogs(false);
                        notify("Security log cleared.");
                      }}
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      className="wp-btn"
                      onClick={() => setConfirmClearLogs(false)}
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="wp-btn"
                    onClick={() => setConfirmClearLogs(true)}
                  >
                    Clear Log
                  </button>
                )
              )}
            </div>
          </div>

          <table className="wp-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Event</th>
                <th>IP</th>
                <th>Account</th>
                <th>Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log) => (
                <tr key={log.id}>
                  <td className="font-mono text-xs text-[var(--wp-muted)] whitespace-nowrap">
                    {log.timestamp}
                  </td>
                  <td className="font-semibold text-[var(--wp-text)] whitespace-nowrap">
                    {log.event}
                  </td>
                  <td className="font-mono text-xs text-[var(--wp-text)] whitespace-nowrap">
                    {log.ipAddress}
                  </td>
                  <td className="text-[var(--wp-text)] whitespace-nowrap">
                    {log.targetUser}
                  </td>
                  <td className="whitespace-nowrap">
                    <span
                      className={`wp-status ${
                        log.status === "BLOCKED"
                          ? "is-closed"
                          : log.status === "WARNING"
                          ? "is-pending"
                          : ""
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="text-xs text-[var(--wp-muted)]">{log.details}</td>
                </tr>
              ))}
              {filteredLogs.length === 0 && (
                <tr>
                  <td colSpan={6} className="wp-empty">
                    No security events recorded.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div key={`users-${view}`} className="wpa-subview-enter space-y-3">
          <div className="wp-toolbar">
            <div className="flex items-center gap-3">
              <span className="wp-count">
                {filteredUsers.length} {filteredUsers.length === 1 ? "user" : "users"}
              </span>
              {selectableIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedIds(allSelected ? [] : selectableIds)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--wp-muted)] hover:text-[var(--wp-text)] transition-colors"
                >
                  <CheckSquare className="w-3.5 h-3.5" strokeWidth={1.6} />
                  <span>{allSelected ? "Deselect all" : "Select all"}</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {view !== "super" && (
                <AdminSelect
                  ariaLabel="Filter by role"
                  value={roleFilter}
                  onChange={setRoleFilter}
                  options={[
                    { value: "all", label: "All Roles" },
                    ...(view === "all" ? [{ value: "Super Admin", label: "Super Admin" }] : []),
                    { value: "Tournament Director", label: "Tournament Director" },
                    { value: "Notices Editor", label: "Notices Editor" },
                    { value: "Adjudication Core", label: "Adjudication Core" },
                  ]}
                />
              )}
              <AdminSelect
                ariaLabel="Filter by status"
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: "all", label: "All Status" },
                  { value: "online", label: "Active" },
                  { value: "offline", label: "Offline" },
                  { value: "suspended", label: "Suspended" },
                ]}
              />
              <AdminExpandableSearch
                ariaLabel="Search users"
                value={q}
                onChange={setQ}
                options={filteredUsers.map((u) => ({
                  id: u.id,
                  title: u.name,
                  meta: `${u.role} · ${u.email}`,
                }))}
                onSelectOption={(opt) => {
                  const target = filteredUsers.find((u) => u.id === opt.id);
                  if (target) openEditor(target);
                }}
              />
            </div>
          </div>

          {selectedIds.length > 0 && (
            <AdminBulkBar
              totalCount={selectableIds.length}
              selectedCount={selectedIds.filter((id) => selectableIds.includes(id)).length}
              allSelected={allSelected}
              onToggleAll={() => setSelectedIds(allSelected ? [] : selectableIds)}
              onClear={() => setSelectedIds([])}
              onBulkTrash={() => setConfirmBulkTrash(true)}
            />
          )}

          {filteredUsers.length === 0 ? (
            <div className="rounded-2xl border border-[var(--wp-line)] bg-[var(--wp-card)] p-8 text-center text-sm text-[var(--wp-muted)]">
              No users match your filters.
            </div>
          ) : (
            <div className="space-y-2.5 lg:space-y-0 lg:rounded-2xl lg:border lg:border-[var(--wp-line)] lg:bg-[var(--wp-card)] lg:divide-y lg:divide-[var(--wp-line-soft)] overflow-hidden">
              {filteredUsers.map((u) => {
                const isSelf = u.id === cms.currentUser.id;
                const isSuspended = u.status === "Inactive";
                const isOnline = !isSuspended && (isSelf || Boolean(u.isOnline));
                const isBusy = busyUserId === u.id;
                const access = formatShortAccess(u);
                const username = u.username || u.email.split("@")[0];
                const cleanDesignation = u.designation?.trim();
                const showDesignation =
                  Boolean(cleanDesignation) &&
                  cleanDesignation!.toLowerCase() !== u.role.toLowerCase() &&
                  cleanDesignation!.toLowerCase() !== username.toLowerCase();
                const lastLoginText = u.lastLogin?.trim();
                const showLastLogin =
                  Boolean(lastLoginText) && !lastLoginText!.toLowerCase().includes("active");

                return (
                  <div
                    key={u.id}
                    className="flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 p-4 rounded-2xl lg:rounded-none border border-[var(--wp-line)] lg:border-0 bg-[var(--wp-card)] lg:bg-transparent transition-colors hover:bg-[var(--wp-hover)]"
                  >
                    {/* Left: Checkbox + Avatar + Identity */}
                    <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                      {!isSelf && (
                        <input
                          type="checkbox"
                          className="wpa-checkbox shrink-0 mt-1 sm:mt-0"
                          aria-label={`Select ${u.name}`}
                          checked={selectedIds.includes(u.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                            )
                          }
                        />
                      )}
                      <div className="relative shrink-0">
                        {u.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={u.avatarUrl}
                            alt={u.name}
                            className="w-10 h-10 rounded-full object-cover border border-[var(--wp-line-strong)]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-[var(--wp-accent-soft)] text-[var(--wp-accent)] font-bold flex items-center justify-center text-xs border border-[var(--wp-line)]">
                            {u.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span
                          aria-hidden="true"
                          className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[var(--wp-card-solid)] ${
                            isOnline
                              ? "bg-emerald-500"
                              : isSuspended
                              ? "bg-rose-500"
                              : "bg-slate-400/70 dark:bg-slate-600"
                          }`}
                        />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            className="font-semibold text-sm text-[var(--wp-text)] hover:text-[var(--wp-accent)] transition-colors text-left"
                            onClick={() => openEditor(u)}
                          >
                            {u.name}
                          </button>
                          <span className="text-xs font-mono text-[var(--wp-muted)]">
                            @{username}
                          </span>
                          {isSelf && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--wp-accent-soft)] text-[var(--wp-accent)]">
                              You
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[var(--wp-muted)] truncate mt-0.5">
                          <span className="font-mono">{u.email}</span>
                          {showDesignation && <span> · {cleanDesignation}</span>}
                        </div>
                      </div>
                    </div>

                    {/* Middle: Role, Access, Status */}
                    <div className="flex items-center gap-2 flex-wrap lg:justify-end">
                      <span className="wp-badge">{u.role}</span>
                      <span className="text-xs text-[var(--wp-muted)] px-2 py-0.5 rounded-full bg-[var(--wp-line-soft)]">
                        {access.primary}
                      </span>
                      {isSuspended ? (
                        <span className="wp-status is-pending">Suspended</span>
                      ) : isOnline ? (
                        <span className="wp-status">Active</span>
                      ) : (
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[var(--wp-line-soft)] text-[var(--wp-muted)]">
                          Offline
                        </span>
                      )}
                      {showLastLogin && (
                        <span className="text-[11px] text-[var(--wp-muted)] hidden xl:inline">
                          {lastLoginText}
                        </span>
                      )}
                    </div>

                    {/* Right: Functional Action Buttons */}
                    <div className="flex items-center gap-2 pt-2.5 lg:pt-0 border-t lg:border-t-0 border-[var(--wp-line-soft)] shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditor(u)}
                        className="wp-btn !min-h-[34px] !px-3 text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" strokeWidth={1.6} />
                        <span>Edit</span>
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleToggleStatus(u)}
                          className="wp-btn !min-h-[34px] !px-3 text-xs"
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.6} />
                          ) : u.status === "Active" ? (
                            <UserX className="w-3.5 h-3.5" strokeWidth={1.6} />
                          ) : (
                            <UserCheck className="w-3.5 h-3.5" strokeWidth={1.6} />
                          )}
                          <span>{u.status === "Active" ? "Suspend" : "Activate"}</span>
                        </button>
                      )}

                      {!isSelf && cms.users.length > 1 && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteUser(u)}
                          aria-label={`Move ${u.name} to Trash`}
                          title="Move to Trash"
                          className="inline-flex items-center justify-center min-h-[34px] min-w-[34px] rounded-xl border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* IN-APP CONFIRMATION MODAL: DELETE USER */}
      {confirmDeleteUser && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm move user to trash"
        >
          <div
            className="wpa-modal-backdrop"
            onClick={() => setConfirmDeleteUser(null)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[var(--wp-card-solid)] border border-[var(--wp-line)] p-6 shadow-2xl wpa-subview-enter text-center">
            <div className="mx-auto mb-4 w-11 h-11 rounded-full bg-rose-500/15 flex items-center justify-center">
              <Trash2 className="w-5 h-5 text-rose-500" strokeWidth={1.6} />
            </div>
            <h3 className="text-base font-bold text-[var(--wp-text)] mb-1.5">
              Move {confirmDeleteUser.name} to Trash?
            </h3>
            <p className="text-xs text-[var(--wp-muted)] mb-5 leading-relaxed">
              This user will lose access immediately. You can restore them from Trash later.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmDeleteUser(null)}
                className="wp-btn min-w-[90px]"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                disabled={busyUserId === confirmDeleteUser.id}
                onClick={() => void executeDeleteUser(confirmDeleteUser)}
                className="wp-btn min-w-[110px] !bg-rose-600 hover:!bg-rose-500 !text-white !border-rose-700"
              >
                <span>{busyUserId === confirmDeleteUser.id ? "Moving…" : "Move to Trash"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* IN-APP CONFIRMATION MODAL: BULK TRASH */}
      {confirmBulkTrash && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm bulk move to trash"
        >
          <div
            className="wpa-modal-backdrop"
            onClick={() => setConfirmBulkTrash(false)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-2xl bg-[var(--wp-card-solid)] border border-[var(--wp-line)] p-6 shadow-2xl wpa-subview-enter text-center">
            <div className="mx-auto mb-4 w-11 h-11 rounded-full bg-rose-500/15 flex items-center justify-center">
              <Trash2 className="w-5 h-5 text-rose-500" strokeWidth={1.6} />
            </div>
            <h3 className="text-base font-bold text-[var(--wp-text)] mb-1.5">
              Move {selectedIds.length} user{selectedIds.length === 1 ? "" : "s"} to Trash?
            </h3>
            <p className="text-xs text-[var(--wp-muted)] mb-5 leading-relaxed">
              Selected accounts will be suspended and moved to Trash.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setConfirmBulkTrash(false)}
                className="wp-btn min-w-[90px]"
              >
                <span>Cancel</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  const targetIds = selectedIds.filter(
                    (id) => selectableIds.includes(id) && id !== cms.currentUser.id
                  );
                  setConfirmBulkTrash(false);
                  if (targetIds.length === 0) return;
                  if (cms.users.length - targetIds.length < 1) {
                    notify("At least one administrator account must remain.");
                    return;
                  }
                  const moved = await cms.bulkDeleteToTrash("user", targetIds);
                  setSelectedIds([]);
                  const res = await cms.flushPushNow();
                  if (res.success) {
                    notify(`Moved ${moved} user(s) to Trash.`);
                  } else {
                    notify(res.error || "Save failed — check connection or sign in again.");
                  }
                }}
                className="wp-btn min-w-[110px] !bg-rose-600 hover:!bg-rose-500 !text-white !border-rose-700"
              >
                <span>Move to Trash</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
