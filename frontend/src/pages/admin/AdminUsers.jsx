import { useCallback, useEffect, useMemo, useState } from "react";
import { FaFileCsv } from "react-icons/fa";
import { buildCsv, downloadCsv } from "../../utils/csv";
import { useLang } from "../../context/LanguageContext";
import { FaUserShield, FaUser, FaTrash, FaCheck, FaTimes, FaEnvelope } from "react-icons/fa";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { api, getErrorMessage } from "../../services/api";
import { useDebounce } from "../../hooks/useDebounce";
import ConfirmDialog from "../../components/ConfirmDialog";
import SearchBar from "../../components/SearchBar";
import Pagination from "../../components/Pagination";
import { usePagination } from "../../hooks/usePagination";

const PAGE_SIZE = 10;
const STATUS_STYLES = {
  approved: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  pending: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  rejected: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
};

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const { t } = useLang();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(null);
  const error = failure ? getErrorMessage(failure, t("Failed to load users")) : "";
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const debouncedQuery = useDebounce(query, 250);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);

  const loadUsers = useCallback(() => {
    setLoading(true);
    api
      .get("/admin/users")
      .then((res) => {
        setUsers(res.data.users || []);
        setFailure(null);
      })
      .catch(setFailure)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const toggleRole = async (targetUser) => {
    const nextRole = targetUser.role === "admin" ? "user" : "admin";
    setUpdatingId(targetUser._id);
    try {
      await api.put(`/admin/users/${targetUser._id}`, { role: nextRole });
      toast.success(t(nextRole === "admin" ? "{name} is now an admin." : "{name} is now a student.", { name: targetUser.name }));
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to update role")));
    } finally {
      setUpdatingId(null);
    }
  };

  const setApproval = async (targetUser, approvalStatus) => {
    setUpdatingId(targetUser._id);
    try {
      await api.put(`/admin/users/${targetUser._id}`, { approvalStatus });
      toast.success(
        approvalStatus === "approved"
          ? t("{name} approved -- they can now log in.", { name: targetUser.name })
          : t("{name}'s registration was rejected.", { name: targetUser.name })
      );
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to update approval status")));
    } finally {
      setUpdatingId(null);
    }
  };

  // For students whose verification email never arrived. Confirmed first because
  // it skips the proof that they own the address.
  const [verifyTarget, setVerifyTarget] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const handleMarkVerified = async () => {
    setVerifying(true);
    try {
      await api.put(`/admin/users/${verifyTarget._id}/verify-email`);
      toast.success(t("{name}'s email is marked as verified.", { name: verifyTarget.name }));
      setVerifyTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to mark the email as verified")));
    } finally {
      setVerifying(false);
    }
  };

  // Approves every pending account currently shown (respects the search box), in
  // batches of 200 to stay inside the server's per-request limit.
  const handleBulkApprove = async () => {
    const ids = filteredUsers.filter((u) => u.approvalStatus === "pending").map((u) => u._id);
    setBulkBusy(true);
    try {
      let approved = 0;
      for (let i = 0; i < ids.length; i += 200) {
        const res = await api.put("/admin/users/bulk-approve", { userIds: ids.slice(i, i + 200) });
        approved += res.data.approved || 0;
      }
      toast.success(t(approved === 1 ? "Approved {n} account." : "Approved {n} accounts.", { n: approved }));
      setBulkOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to approve accounts")));
    } finally {
      setBulkBusy(false);
      loadUsers();
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/admin/users/${deleteTarget._id}`);
      toast.success(t("User deleted."));
      setDeleteTarget(null);
      loadUsers();
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to delete user")));
    } finally {
      setDeleting(false);
    }
  };

  const statusCounts = useMemo(() => {
    const counts = { all: users.length, pending: 0, approved: 0, rejected: 0 };
    users.forEach((u) => {
      if (counts[u.approvalStatus] !== undefined) counts[u.approvalStatus] += 1;
    });
    return counts;
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = debouncedQuery.toLowerCase();
    return users.filter(
      (u) =>
        (statusFilter === "all" || u.approvalStatus === statusFilter) &&
        (u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.studentId || "").toLowerCase().includes(q))
    );
  }, [users, debouncedQuery, statusFilter]);

  const { page, setPage, totalPages, pageItems: pagedUsers } = usePagination(filteredUsers, PAGE_SIZE);

  // Exports exactly what the filters/search currently show (all pages, not just
  // the visible one), so "pending students" or "BIT semester 3" can be pulled out.
  const exportCsv = () => {
    const header = ["Name", "Email", "Student ID", "Program", "Semester", "Phone", "Status", "Role", "Email language", "Joined"];
    const rows = filteredUsers.map((u) => [
      u.name,
      u.email,
      u.studentId || "",
      u.program || "",
      u.semester || "",
      u.phone || "",
      u.approvalStatus,
      u.role,
      u.language === "ne" ? "Nepali" : "English",
      u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "",
    ]);
    downloadCsv("pcps-students.csv", buildCsv(header, rows));
  };

  const pendingCount = users.filter((u) => u.approvalStatus === "pending").length;
  const pendingShown = filteredUsers.filter((u) => u.approvalStatus === "pending").length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-800 dark:text-slate-100">
          {t("Manage Users")}
        </h1>
        <p className="text-slate-500 dark:text-slate-400">
          {t(users.length === 1 ? "{n} registered student" : "{n} registered students", { n: users.length })}
          {pendingCount > 0 && (
            <span className="ml-2 badge bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400">
              {t("{n} awaiting approval", { n: pendingCount })}
            </span>
          )}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-900/20 px-3 py-2 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}

      <div className="max-w-sm">
        <SearchBar value={query} onChange={setQuery} placeholder={t("Search by name, email or student ID...")} />
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("Filter by approval status")}>
        {["all", "pending", "approved", "rejected"].map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setStatusFilter(status)}
            aria-pressed={statusFilter === status}
            className={`rounded-full px-3 py-3 text-xs font-semibold capitalize transition-colors sm:py-1.5 ${
              statusFilter === status
                ? "bg-primary-500 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            }`}
          >
            {t(status)} ({statusCounts[status]})
          </button>
        ))}
        {statusFilter === "pending" && filteredUsers.length > 0 && (
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="ml-auto flex items-center gap-1.5 rounded-lg bg-primary-500 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-600"
          >
            <FaCheck /> {t("Approve all")} ({filteredUsers.length})
          </button>
        )}
        <button
          type="button"
          onClick={exportCsv}
          disabled={filteredUsers.length === 0}
          className={`${statusFilter === "pending" && filteredUsers.length > 0 ? "" : "ml-auto "}flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-3 text-xs sm:py-1.5 font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50 dark:bg-emerald-900/30 dark:text-emerald-400 dark:hover:bg-emerald-900/50`}
        >
          <FaFileCsv /> {t("Export CSV")} ({filteredUsers.length})
        </button>
      </div>

      <div className="card-surface divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="flex justify-center p-10">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
          </div>
        ) : filteredUsers.length === 0 ? (
          <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            {users.length === 0 ? t("No registered students yet.") : t("No users match your search or filter.")}
          </p>
        ) : (
          pagedUsers.map((u) => {
            const isSelf = u._id === currentUser?.id;
            const isPending = u.approvalStatus === "pending";
            return (
              <div key={u._id} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                    {u.name} {isSelf && <span className="text-xs text-slate-500 dark:text-slate-400">{t("(you)")}</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email}</p>
                </div>

                <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:shrink-0">
                  {!u.emailVerified && (
                    <span
                      className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      title={t("Hasn't clicked their email verification link yet")}
                    >
                      <FaEnvelope className="mr-1 text-[10px]" /> {t("Unverified")}
                    </span>
                  )}
                  {!u.emailVerified && (
                    <button
                      onClick={() => setVerifyTarget(u)}
                      aria-label={t("Mark {name}'s email as verified", { name: u.name })}
                      className="hit-v rounded-full px-2 py-0.5 text-xs font-semibold text-primary-600 underline underline-offset-2 hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-900/30"
                    >
                      {t("Mark verified")}
                    </button>
                  )}
                  <span className={`badge ${STATUS_STYLES[u.approvalStatus]}`}>{t(u.approvalStatus)}</span>
                  <span
                    className={`badge ${
                      u.role === "admin"
                        ? "bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {t(u.role)}
                  </span>
                </div>

                <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-40">
                  {isPending && (
                    <>
                      <button
                        onClick={() => setApproval(u, "approved")}
                        disabled={updatingId === u._id}
                        title={t("Approve")}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-30 dark:hover:bg-emerald-900/20"
                      >
                        <FaCheck />
                      </button>
                      <button
                        onClick={() => setApproval(u, "rejected")}
                        disabled={updatingId === u._id}
                        title={t("Reject")}
                        className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 disabled:opacity-30 dark:hover:bg-rose-900/20"
                      >
                        <FaTimes />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => toggleRole(u)}
                    disabled={isSelf || updatingId === u._id}
                    title={isSelf ? t("You can't change your own role") : u.role === "admin" ? t("Demote to student") : t("Promote to admin")}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-primary-50 hover:text-primary-600 disabled:opacity-30 disabled:hover:bg-transparent dark:hover:bg-primary-900/20"
                  >
                    {u.role === "admin" ? <FaUser /> : <FaUserShield />}
                  </button>
                  <button
                    onClick={() => setDeleteTarget(u)}
                    disabled={isSelf}
                    aria-label={t("Delete {name}", { name: u.name })}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 disabled:opacity-30 disabled:hover:bg-transparent dark:hover:bg-rose-900/20"
                  >
                    <FaTrash />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <ConfirmDialog
        isOpen={bulkOpen}
        onClose={() => setBulkOpen(false)}
        onConfirm={handleBulkApprove}
        confirming={bulkBusy}
        tone="success"
        confirmLabel="Approve all"
        confirmingLabel="Approving..."
        title="Approve all pending accounts?"
        message={t("This approves the {n} shown here and emails each person that they can log in.", { n: t(pendingShown === 1 ? "{n} pending account" : "{n} pending accounts", { n: pendingShown }) })}
      />

      <ConfirmDialog
        isOpen={!!verifyTarget}
        onClose={() => setVerifyTarget(null)}
        onConfirm={handleMarkVerified}
        confirming={verifying}
        tone="success"
        confirmLabel="Mark verified"
        confirmingLabel="Saving..."
        title="Mark this email as verified?"
        message={t("Only do this if you know {email} really belongs to {name} (for example, they told you the verification email never arrived). It does not approve the account -- that is a separate step.", { email: verifyTarget?.email, name: verifyTarget?.name })}
      />

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        confirming={deleting}
        title="Delete this user?"
        message={t("This will permanently delete “{name}”'s account, along with their club memberships and event registrations. This can't be undone.", { name: deleteTarget?.name })}
      />
    </div>
  );
}
