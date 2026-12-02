import { useEffect, useMemo, useState } from "react";
import { FaHistory, FaFileCsv } from "react-icons/fa";
import { api, getErrorMessage } from "../../services/api";
import { actionLabel, actionTone, actionGroup } from "../../utils/auditLabels";
import SearchBar from "../../components/SearchBar";
import { useDebounce } from "../../hooks/useDebounce";
import Pagination from "../../components/Pagination";
import { usePagination } from "../../hooks/usePagination";
import { activityCsv } from "../../utils/activityCsv";
import { downloadCsv } from "../../utils/csv";
import { useLang } from "../../context/LanguageContext";

const PAGE_SIZE = 15;

const TONE_CLASS = {
  danger: "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400",
  good: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  info: "bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};

const GROUPS = [
  ["all", "All"],
  ["user", "People"],
  ["event", "Events"],
  ["club", "Clubs"],
];

function formatWhen(iso) {
  return new Date(iso).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function AdminActivity() {
  const { t } = useLang();
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(null);
  const error = failure ? getErrorMessage(failure, t("Failed to load activity")) : "";
  const [group, setGroup] = useState("all");
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 250);

  useEffect(() => {
    api
      .get("/admin/audit")
      .then((res) => setEntries(res.data.entries || []))
      .catch(setFailure)
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return entries.filter(
      (e) =>
        (group === "all" || actionGroup(e.action) === group) &&
        (!q || e.summary.toLowerCase().includes(q) || (e.actorName || "").toLowerCase().includes(q))
    );
  }, [entries, group, debouncedQuery]);

  const { page, setPage, totalPages, pageItems } = usePagination(filtered, PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-800 dark:text-slate-100">{t("Activity")}</h1>
        <p className="text-slate-500 dark:text-slate-400">
          {t("Who approved, rejected, promoted or deleted what. Entries are kept for a year.")}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-72">
          <SearchBar value={query} onChange={setQuery} placeholder={t("Search by person or detail...")} />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("Filter by kind of action")}>
          {GROUPS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setGroup(value)}
              aria-pressed={group === value}
              className={`rounded-full px-3 py-3 text-xs font-semibold transition-colors sm:py-1.5 ${
                group === value
                  ? "bg-primary-500 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {t(label)}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => downloadCsv("pcps-activity.csv", activityCsv(filtered, actionLabel))}
          disabled={filtered.length === 0}
          className="ml-auto flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50 sm:py-2 dark:bg-emerald-900/30 dark:text-emerald-400 dark:hover:bg-emerald-900/50"
        >
          <FaFileCsv /> {t("Export CSV")} ({filtered.length})
        </button>
      </div>

      <div className="card-surface p-6">
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
          </div>
        ) : error ? (
          <p role="alert" className="py-10 text-center text-sm text-rose-700 dark:text-rose-400">{error}</p>
        ) : entries.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            <FaHistory className="mx-auto mb-2 text-2xl text-slate-300" />
            {t("No admin activity recorded yet.")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">{t("No activity matches your filter.")}</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pageItems.map((entry) => (
              <div key={entry._id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 dark:text-slate-100">{entry.summary}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("by {name}", { name: entry.actorName })} · {formatWhen(entry.createdAt)}
                  </p>
                </div>
                <span className={`badge shrink-0 ${TONE_CLASS[actionTone(entry.action)]}`}>
                  {t(actionLabel(entry.action))}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
