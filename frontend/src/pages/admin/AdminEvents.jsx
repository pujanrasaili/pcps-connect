import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaPlus, FaEdit, FaTrash, FaCalendarAlt, FaUserFriends, FaRegCopy, FaLock, FaLockOpen, FaFileCsv } from "react-icons/fa";
import { useEvents } from "../../context/EventsContext";
import { useUnsavedWarning } from "../../hooks/useUnsavedWarning";
import { useClubs } from "../../context/ClubsContext";
import { useToast } from "../../context/ToastContext";
import { useAuth } from "../../context/AuthContext";
import { useLedClubs } from "../../hooks/useLedClubs";
import { api, getErrorMessage, resolveUploadUrl } from "../../services/api";
import { formatDateAndTime, isUpcoming } from "../../utils/formatDate";
import { useDebounce } from "../../hooks/useDebounce";
import { useLang } from "../../context/LanguageContext";
import Modal from "../../components/Modal";
import ConfirmDialog from "../../components/ConfirmDialog";
import AttendeesModal from "../../components/AttendeesModal";
import AttendanceReportCard from "../../components/AttendanceReportCard";
import SearchBar from "../../components/SearchBar";
import { ADMIN_EVENT_TABS, countAdminEvents, filterAdminEvents } from "../../utils/adminEventFilters";
import Button from "../../components/Button";
import EventFormFields from "../../components/EventFormFields";
import Pagination from "../../components/Pagination";
import { usePagination } from "../../hooks/usePagination";
import { isoToLocalInput, localInputToIso } from "../../utils/dateTimeInput";
import { clubOverlap } from "../../utils/clubOverlap";
import { isRegistrationClosed } from "../../utils/registrationDeadline";
import { shrinkImage } from "../../utils/resizeImage";
import { eventsCsv } from "../../utils/eventsCsv";
import { useVenues } from "../../hooks/useVenues";
import { downloadCsv } from "../../utils/csv";

const PAGE_SIZE = 10;
const EMPTY_FORM = {
  title: "",
  description: "",
  date: "",
  endDate: "",
  location: "",
  capacity: 100,
  category: "",
  price: "Free",
  club: "",
  coHosts: [],
  requiresApproval: false,
  registrationDeadline: "",
  repeat: "none",
  repeatCount: 4,
  copyRoles: false,
};

export default function AdminEvents() {
  const { events, loading, error, refreshEvents, loadAllEvents } = useEvents();
  // Managing events means seeing the whole history, not just the recent months.
  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);
  const { clubs: allClubs } = useClubs();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { clubs: ledClubs } = useLedClubs();
  const toast = useToast();
  const { t } = useLang();
  const venues = useVenues();
  const categoryOptions = useMemo(() => {
    const seen = new Map();
    for (const e of events) {
      const name = String(e.category || "").trim();
      if (name && name.toLowerCase() !== "general" && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
    }
    return [...seen.values()].sort((x, y) => x.localeCompare(y));
  }, [events]);

  // A club leader (not an admin) sees and manages only their own clubs' events,
  // and every event they create must belong to one of those clubs.
  const leaderMode = user?.role !== "admin";
  const ledIds = useMemo(() => new Set(ledClubs.map((c) => c._id)), [ledClubs]);
  const clubs = leaderMode ? allClubs.filter((c) => ledIds.has(c._id)) : allClubs;
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const debouncedQuery = useDebounce(query, 250);
  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const formOverlap = useMemo(() => clubOverlap(form, events, editingEvent?._id), [form, events, editingEvent]);
  const [imageFile, setImageFile] = useState(null);
  const [saving, setSaving] = useState(false);
  // True once something has been typed, so closing the form can ask before throwing it away.
  const [touched, setTouched] = useState(false);
  useUnsavedWarning(formOpen && touched);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [attendeesEvent, setAttendeesEvent] = useState(null);
  const [duplicatedFrom, setDuplicatedFrom] = useState(null);

  // Leaders get a turnout summary for their own clubs (admins see theirs on the overview).
  const [report, setReport] = useState(null);
  useEffect(() => {
    if (!leaderMode || ledClubs.length === 0) return;
    api
      .get("/admin/attendance-report")
      .then((res) => setReport(res.data))
      .catch(() => setReport(null));
  }, [leaderMode, ledClubs.length]);

  const visibleEvents = useMemo(
    () => (leaderMode ? events.filter((e) => [e.club, ...(e.coHosts || [])].some((c) => ledIds.has(c?._id || c))) : events),
    [events, leaderMode, ledIds]
  );

  // "My Clubs" links here with ?club=<id> to show one club's events (as host or co-host).
  const clubFilterId = searchParams.get("club") || "";
  const clubFilter = clubFilterId ? allClubs.find((c) => c._id === clubFilterId) || null : null;
  const scopedEvents = useMemo(
    () => (clubFilter ? visibleEvents.filter((e) => [e.club, ...(e.coHosts || [])].some((c) => (c?._id || c) === clubFilter._id)) : visibleEvents),
    [visibleEvents, clubFilter]
  );
  const showAllClubs = () => setSearchParams({}, { replace: true });

  const filteredEvents = useMemo(
    () => filterAdminEvents(scopedEvents, { tab, query: debouncedQuery }),
    [scopedEvents, tab, debouncedQuery]
  );
  const tabCounts = useMemo(() => countAdminEvents(scopedEvents), [scopedEvents]);

  const { page, setPage, totalPages, pageItems: pagedEvents } = usePagination(filteredEvents, PAGE_SIZE);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setTouched(true);
    setForm((prev) => {
      const next = { ...prev, [name]: type === "checkbox" ? checked : value };
      // Moving the start moves the end with it, so the length stays the same.
      if (name === "date" && prev.date && prev.endDate && value) {
        const delta = new Date(value).getTime() - new Date(prev.date).getTime();
        if (!Number.isNaN(delta)) next.endDate = isoToLocalInput(new Date(new Date(prev.endDate).getTime() + delta).toISOString());
      }
      return next;
    });
  };

  const openCreate = () => {
    setDuplicatedFrom(null);
    setEditingEvent(null);
    setForm({ ...EMPTY_FORM, club: (clubFilter && clubs.some((c) => c._id === clubFilter._id) ? clubFilter._id : leaderMode ? clubs[0]?._id : "") || "" });
    setImageFile(null);
    setTouched(false);
    setFormOpen(true);
  };

  // Starts a brand-new event pre-filled from an existing one, for events that
  // repeat (weekly workshops, annual fests). The date is left blank on purpose
  // so a copy can't be saved with the old, already-past date, and the image
  // isn't copied -- pick one again or leave it for the default.
  const openDuplicate = (event) => {
    setEditingEvent(null);
    setDuplicatedFrom(event);
    setForm({
      title: event.title || "",
      description: event.description || "",
      date: "",
      endDate: "",
      location: event.location || "",
      capacity: event.capacity ?? 100,
      category: event.category || "",
      price: event.price || "Free",
      club: event.club?._id || event.club || "",
      coHosts: (event.coHosts || []).map((c) => c?._id || c),
      requiresApproval: !!event.requiresApproval,
      registrationDeadline: "",
      repeat: "none",
      repeatCount: 4,
      copyRoles: (event.volunteerRoles || []).length > 0,
    });
    setImageFile(null);
    setTouched(false);
    setFormOpen(true);
  };

  const openEdit = (event) => {
    setDuplicatedFrom(null);
    setEditingEvent(event);
    setForm({
      title: event.title || "",
      description: event.description || "",
      date: isoToLocalInput(event.date),
      endDate: isoToLocalInput(event.endDate),
      location: event.location || "",
      capacity: event.capacity ?? 100,
      category: event.category || "",
      price: event.price || "Free",
      club: event.club?._id || event.club || "",
      coHosts: (event.coHosts || []).map((c) => c?._id || c),
      requiresApproval: !!event.requiresApproval,
      registrationDeadline: isoToLocalInput(event.registrationDeadline),
      repeat: "none",
      repeatCount: 4,
    });
    setImageFile(null);
    setTouched(false);
    setFormOpen(true);
  };

  // Closing with the X, Escape or a click outside asks first if something was typed.
  const closeForm = () => {
    if (touched && !window.confirm(t("Discard what you've typed? This event hasn't been saved."))) return;
    setFormOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    const formData = new FormData();
    Object.entries(form).forEach(([key, value]) => {
      // Repeating only applies to creating; an edit changes this one event.
      if ((key === "repeat" || key === "repeatCount") && (editingEvent || form.repeat === "none")) return;
      if (key === "copyRoles") return; // sent below as the list itself
      if (key === "coHosts") {
        // Only an admin names co-hosting clubs; the server ignores anyone else.
        if (!leaderMode) formData.append("coHosts", JSON.stringify(value.filter((id) => id !== form.club)));
        return;
      }
      // Times go to the server as exact instants (see utils/dateTimeInput.js).
      formData.append(key, key === "date" || key === "endDate" || key === "registrationDeadline" ? localInputToIso(value) : value);
    });
    // A duplicate can carry over the roles volunteers sign up for (names and places only).
    if (!editingEvent && duplicatedFrom && form.copyRoles) {
      formData.append(
        "volunteerRoles",
        JSON.stringify((duplicatedFrom.volunteerRoles || []).map((r) => ({ name: r.name, slots: r.slots })))
      );
    }
    // A duplicate keeps the sign-up questions too (the old answers stay behind).
    if (!editingEvent && duplicatedFrom && (duplicatedFrom.signupQuestions || []).length > 0) {
      formData.append(
        "signupQuestions",
        JSON.stringify(duplicatedFrom.signupQuestions.map((q) => ({ text: q.text, required: !!q.required })))
      );
    }
    // A duplicate keeps the sponsors too.
    if (!editingEvent && duplicatedFrom && (duplicatedFrom.sponsors || []).length > 0) {
      formData.append("sponsors", JSON.stringify(duplicatedFrom.sponsors.map((s) => ({ name: s.name, url: s.url || "" }))));
    }
    // Big phone photos are shrunk first so they fit the server's 5 MB limit.
    if (imageFile) formData.append("image", await shrinkImage(imageFile));

    try {
      if (editingEvent) {
        await api.put(`/events/${editingEvent._id}`, formData);
        toast.success(t("Event updated."));
      } else {
        const { data } = await api.post("/events/create", formData);
        toast.success(data?.createdCount > 1 ? t("{n} events created.", { n: data.createdCount }) : t("Event created."));
      }
      await refreshEvents();
      setFormOpen(false);
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to save event")));
    } finally {
      setSaving(false);
    }
  };

  // One-click "stop taking sign-ups now" / "open it again" for an upcoming event.
  const [togglingId, setTogglingId] = useState(null);
  const toggleRegistration = async (event) => {
    const closing = !isRegistrationClosed(event);
    setTogglingId(event._id);
    try {
      await api.put(`/events/${event._id}`, { registrationDeadline: closing ? new Date().toISOString() : "" });
      toast.success(closing ? t("Registration closed. People already registered keep their place.") : t("Registration is open again."));
      await refreshEvents();
    } catch (err) {
      toast.error(getErrorMessage(err, t("Couldn't change registration")));
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/events/${deleteTarget._id}`);
      toast.success(t("Event deleted."));
      await refreshEvents();
      setDeleteTarget(null);
    } catch (err) {
      toast.error(getErrorMessage(err, t("Failed to delete event")));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-800 dark:text-slate-100">
            {leaderMode ? t("My Club Events") : t("Manage Events")}
          </h1>
          <p className="text-slate-500 dark:text-slate-400">{t(scopedEvents.length === 1 ? "{n} event total" : "{n} events total", { n: scopedEvents.length })}</p>
          {clubFilter && (
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-primary-50 px-3 py-1 font-medium text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
                {t("Showing events of {club}", { club: clubFilter.name })}
              </span>
              <button type="button" onClick={showAllClubs} className="font-medium text-primary-700 underline underline-offset-2 hover:text-primary-800 dark:text-primary-300">
                {t("Show all clubs")}
              </button>
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => downloadCsv("pcps-events.csv", eventsCsv(filteredEvents))}
            disabled={filteredEvents.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 disabled:opacity-50 sm:py-2 dark:bg-emerald-900/30 dark:text-emerald-400 dark:hover:bg-emerald-900/50"
          >
            <FaFileCsv /> {t("Export CSV")} ({filteredEvents.length})
          </button>
          <Button icon={FaPlus} onClick={openCreate}>
            {t("Add Event")}
          </Button>
        </div>
      </div>

      {leaderMode && <AttendanceReportCard report={report} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-sm">
          <SearchBar value={query} onChange={setQuery} placeholder={t("Search events...")} />
        </div>
        <div className="inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label={t("Filter events")}>
          {ADMIN_EVENT_TABS.filter(([value]) => value !== "pending" || tabCounts.pending > 0 || tab === "pending").map(([value, label]) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              aria-pressed={tab === value}
              className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors sm:py-1.5 ${
                tab === value
                  ? "bg-white text-primary-600 shadow-xs dark:bg-slate-900 dark:text-primary-300"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {t(label)} <span className="font-normal">({tabCounts[value]})</span>
            </button>
          ))}
        </div>
      </div>

      <div className="card-surface divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="flex justify-center p-10">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
          </div>
        ) : (
          pagedEvents.map((event) => (
            <div key={event._id} className="flex flex-wrap items-center gap-3 p-4 sm:flex-nowrap">
              {event.image ? (
                <img
                  src={resolveUploadUrl(event.image, 160)}
                  alt="" loading="lazy" decoding="async"
                  className="h-14 w-14 shrink-0 rounded-lg object-cover bg-slate-100 dark:bg-slate-800"
                />
              ) : (
                <span aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-xl text-primary-500 dark:bg-primary-900/30 dark:text-primary-300">
                  <FaCalendarAlt />
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-800 dark:text-slate-100">{event.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatDateAndTime(event.date)} · {t("{count}/{capacity} registered", { count: event.registeredCount ?? 0, capacity: event.capacity ?? 100 })}{event.requiresApproval ? ` · ${t("approval needed")}` : ""}
                  {event.pendingCount > 0 && (
                    <span className="font-semibold text-amber-700 dark:text-amber-400"> · {t("{n} awaiting your decision", { n: event.pendingCount })}</span>
                  )}
                  {event.averageRating != null && ` · ★ ${event.averageRating.toFixed(1)} (${event.ratingCount})`}
                  {isUpcoming(event.date) && isRegistrationClosed(event) && (
                    <span className="font-semibold text-slate-700 dark:text-slate-200"> · {t("registration closed")}</span>
                  )}
                </p>
              </div>
              <div className="flex w-full shrink-0 items-center justify-end gap-1 sm:w-auto">
                <button
                  onClick={() => setAttendeesEvent(event)}
                  aria-label={t("View attendees for {title}", { title: event.title })}
                  title={t("View attendees")}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-900/20"
                >
                  <FaUserFriends />
                </button>
                {isUpcoming(event.date) && (
                  <button
                    onClick={() => toggleRegistration(event)}
                    disabled={togglingId === event._id}
                    aria-label={isRegistrationClosed(event) ? t("Reopen registration for {title}", { title: event.title }) : t("Close registration for {title}", { title: event.title })}
                    title={isRegistrationClosed(event) ? t("Reopen registration") : t("Close registration now")}
                    className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-amber-50 hover:text-amber-600 disabled:opacity-50 dark:hover:bg-amber-900/20"
                  >
                    {isRegistrationClosed(event) ? <FaLockOpen /> : <FaLock />}
                  </button>
                )}
                {/* Past events have no lock: keep the other buttons in the same columns. */}
                {!isUpcoming(event.date) && <span aria-hidden="true" className="hidden h-9 w-9 sm:block" />}
                <button
                  onClick={() => openDuplicate(event)}
                  aria-label={t("Duplicate {title}", { title: event.title })}
                  title={t("Duplicate as a new event")}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-accent-50 hover:text-accent-500 dark:hover:bg-accent-900/20"
                >
                  <FaRegCopy />
                </button>
                <button
                  onClick={() => openEdit(event)}
                  aria-label={t("Edit {title}", { title: event.title })}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-primary-50 hover:text-primary-600 dark:hover:bg-primary-900/20"
                >
                  <FaEdit />
                </button>
                <button
                  onClick={() => setDeleteTarget(event)}
                  aria-label={t("Delete {title}", { title: event.title })}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-900/20"
                >
                  <FaTrash />
                </button>
              </div>
            </div>
          ))
        )}
        {!loading && error && filteredEvents.length === 0 && (
          <div className="p-6 text-center" role="alert">
            <p role="alert" className="font-medium text-rose-700 dark:text-rose-400">{t("Couldn't load events.")}</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{error}</p>
            <button type="button" onClick={() => refreshEvents()} className="btn-outline mt-3">{t("Try again")}</button>
          </div>
        )}
        {!loading && !error && filteredEvents.length === 0 && (
          <p className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
            <FaCalendarAlt className="mx-auto mb-2 text-2xl text-slate-300" />
            {scopedEvents.length === 0 ? t("No events yet. Click “Add Event” to create one.") : t("No events match your search or filter.")}
          </p>
        )}
      </div>

      <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />

      <Modal isOpen={formOpen} onClose={closeForm} title={editingEvent ? t("Edit Event") : t("Add Event")} size="lg">
        <form onSubmit={handleSubmit} className="space-y-4">
          <EventFormFields
            form={form}
            setForm={setForm}
            onChange={handleChange}
            onImageChange={(file) => {
              setTouched(true);
              setImageFile(file);
            }}
            clubs={clubs}
            allClubs={allClubs}
            venues={venues}
            categoryOptions={categoryOptions}
            formOverlap={formOverlap}
            editingEvent={editingEvent}
            duplicatedFrom={duplicatedFrom}
            leaderMode={leaderMode}
            saving={saving}
          />
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        confirming={deleting}
        title="Delete this event?"
        message={t("This will permanently delete “{title}” and all student registrations for it. This can't be undone.", { title: deleteTarget?.title })}
      />

      <AttendeesModal event={attendeesEvent} onClose={() => setAttendeesEvent(null)} />
    </div>
  );
}
