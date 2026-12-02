import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FaUsers,
  FaCalendarAlt,
  FaUserFriends,
  FaClipboardList,
  FaArrowRight,
  FaExclamationCircle,
} from "react-icons/fa";
import StatsCard from "../../components/StatsCard";
import { useClubs } from "../../context/ClubsContext";
import { useEvents } from "../../context/EventsContext";
import { api, getErrorMessage } from "../../services/api";
import AttendanceReportCard from "../../components/AttendanceReportCard";
import InsightsCard from "../../components/InsightsCard";
import WeekSummaryCard from "../../components/WeekSummaryCard";
import EmailStatusCard from "../../components/EmailStatusCard";
import SiteNoticeCard from "../../components/SiteNoticeCard";
import { formatDate, isUpcoming } from "../../utils/formatDate";
import { useRequestCounts } from "../../hooks/useRequestCounts";
import { useLang } from "../../context/LanguageContext";

export default function AdminOverview() {
  const { t } = useLang();
  const { clubs } = useClubs();
  const { events, loadAllEvents } = useEvents();
  // The totals on this page count every event ever, not just the recent ones.
  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);
  const { counts: clubRequestCounts } = useRequestCounts();
  const [users, setUsers] = useState(null);
  const [failure, setFailure] = useState(null);
  const error = failure ? getErrorMessage(failure, t("Failed to load users")) : "";
  const [report, setReport] = useState(null);
  const [insights, setInsights] = useState(null);
  const [week, setWeek] = useState(null);
  const [emailProvider, setEmailProvider] = useState(null);

  useEffect(() => {
    api
      .get("/admin/users")
      .then((res) => setUsers(res.data.users || []))
      .catch(setFailure);
    // The report is a nice-to-have; if it fails the rest of the page still works.
    api
      .get("/admin/attendance-report")
      .then((res) => setReport(res.data))
      .catch(() => setReport(null));
    api
      .get("/admin/insights")
      .then((res) => setInsights(res.data))
      .catch(() => setInsights(null));
    // Only a hint about the email setup; a failed check just hides it.
    api
      .get("/health")
      .then((res) => setEmailProvider(res.data.email || null))
      .catch(() => setEmailProvider(null));
    api
      .get("/admin/week")
      .then((res) => setWeek(res.data))
      .catch(() => setWeek(null));
  }, []);

  const totalRegistrations = events.reduce((sum, e) => sum + (e.registeredCount || 0), 0);
  const pendingUsers = users?.filter((u) => u.approvalStatus === "pending") ?? [];
  // Join requests waiting on an organiser, across upcoming events that need approval.
  const pendingRequests = events.filter((e) => isUpcoming(e.date)).reduce((sum, e) => sum + (e.pendingCount || 0), 0);
  // Students waiting to join clubs that approve their members.
  const pendingClubRequests = Object.values(clubRequestCounts).reduce((sum, n) => sum + n, 0);
  const nextEvents = events
    .filter((e) => isUpcoming(e.date))
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-800 dark:text-slate-100">
          {t("Admin Overview")}
        </h1>
        <p className="text-slate-500 dark:text-slate-400">
          {t("A snapshot of everything happening on PCPS Connect.")}
        </p>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-rose-50 dark:bg-rose-900/20 px-3 py-2 text-sm text-rose-700 dark:text-rose-400">
          {error}
        </p>
      )}

      {/* The single most actionable thing on this page -- students can't log
          in until an admin approves them, so this needs to be impossible to
          miss the moment someone lands here, not buried a click away on the
          Users page. */}
      {pendingUsers.length > 0 && (
        <Link
          to="/admin/users"
          className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 transition-colors hover:bg-amber-100 dark:border-amber-900/50 dark:bg-amber-900/20 dark:hover:bg-amber-900/30"
        >
          <FaExclamationCircle className="shrink-0 text-lg text-amber-500" />
          <p className="flex-1 text-sm font-medium text-amber-800 dark:text-amber-300">
            {t(pendingUsers.length === 1 ? "{n} student is waiting for approval" : "{n} students are waiting for approval", { n: pendingUsers.length })}
          </p>
          <FaArrowRight className="shrink-0 text-xs text-amber-700 dark:text-amber-400" />
        </Link>
      )}

      {pendingRequests > 0 && (
        <Link
          to="/admin/events"
          className="flex items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 p-4 transition-colors hover:bg-primary-100 dark:border-primary-900/50 dark:bg-primary-900/20 dark:hover:bg-primary-900/30"
        >
          <FaExclamationCircle className="shrink-0 text-lg text-primary-500" />
          <p className="flex-1 text-sm font-medium text-primary-800 dark:text-primary-200">
            {t(pendingRequests === 1 ? "{n} request to join an event is waiting for a decision" : "{n} requests to join events are waiting for a decision", { n: pendingRequests })}
          </p>
          <FaArrowRight className="shrink-0 text-xs text-primary-700 dark:text-primary-300" />
        </Link>
      )}

      {pendingClubRequests > 0 && (
        <Link
          to="/admin/clubs"
          className="flex items-center gap-3 rounded-xl border border-primary-200 bg-primary-50 p-4 transition-colors hover:bg-primary-100 dark:border-primary-900/50 dark:bg-primary-900/20 dark:hover:bg-primary-900/30"
        >
          <FaExclamationCircle className="shrink-0 text-lg text-primary-500" />
          <p className="flex-1 text-sm font-medium text-primary-800 dark:text-primary-200">
            {t(pendingClubRequests === 1 ? "{n} student is waiting to join clubs that approve their members" : "{n} students are waiting to join clubs that approve their members", { n: pendingClubRequests })}
          </p>
          <FaArrowRight className="shrink-0 text-xs text-primary-700 dark:text-primary-300" />
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
        <StatsCard icon={FaUsers} label={t("Total Clubs")} value={clubs.length} accent="primary" />
        <StatsCard icon={FaCalendarAlt} label={t("Total Events")} value={events.length} accent="accent" />
        <StatsCard icon={FaUserFriends} label={t("Registered Students")} value={users?.length ?? "—"} accent="emerald" />
        <StatsCard icon={FaClipboardList} label={t("Registrations")} value={totalRegistrations} accent="amber" />
      </div>

      <EmailStatusCard provider={emailProvider} />

      <WeekSummaryCard week={week} />

      <SiteNoticeCard />

      <InsightsCard insights={insights} />

      <AttendanceReportCard report={report} />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="card-surface p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-slate-800 dark:text-slate-100">{t("Coming Up")}</h2>
            <Link to="/admin/events" className="hit-v text-xs font-semibold text-primary-600 dark:text-primary-300">
              {t("View all")}
            </Link>
          </div>
          {nextEvents.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{t("No upcoming events scheduled.")}</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {nextEvents.map((e) => (
                <li key={e._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">{e.title}</span>
                  <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                    {formatDate(e.date)} &middot; {e.registeredCount || 0}/{e.capacity}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <QuickLink to="/admin/clubs" label="Manage Clubs" desc="Add, edit, or remove clubs" />
          <QuickLink to="/admin/events" label="Manage Events" desc="Add, edit, or remove events" />
          <QuickLink to="/admin/users" label="Manage Users" desc="View students, manage roles" />
        </div>
      </div>
    </div>
  );
}

function QuickLink({ to, label, desc }) {
  const { t } = useLang();
  return (
    <Link
      to={to}
      className="card-surface flex items-center justify-between p-5 transition-shadow hover:shadow-soft"
    >
      <div>
        <p className="font-semibold text-slate-800 dark:text-slate-100">{t(label)}</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t(desc)}</p>
      </div>
      <FaArrowRight className="shrink-0 text-primary-500" />
    </Link>
  );
}
