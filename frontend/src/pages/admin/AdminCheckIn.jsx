import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FaCheckCircle, FaExclamationCircle, FaQrcode } from "react-icons/fa";
import { api, getErrorMessage } from "../../services/api";
import { formatDate } from "../../utils/formatDate";
import { addScan, sessionCounts } from "../../utils/checkInLog";
import { useLang } from "../../context/LanguageContext";

// Landing page for the QR a student shows at the door. The admin scans it with
// their phone's camera, which opens /admin/check-in?code=..., and the student
// is marked as attended straight away. A pasted code works too, for when
// scanning isn't possible.
export default function AdminCheckIn() {
  const { t } = useLang();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCode = searchParams.get("code");
  const [manualCode, setManualCode] = useState("");
  const [result, setResult] = useState(null);
  const [failure, setFailure] = useState(null);
  const error = failure ? getErrorMessage(failure, t("Check-in failed")) : "";
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState([]);
  const lastSubmitted = useRef(null);

  const checkIn = useCallback(async (code) => {
    setBusy(true);
    setFailure(null);
    setResult(null);
    try {
      const res = await api.post("/admin/check-in", { code });
      setResult(res.data);
      setLog((prev) => addScan(prev, res.data));
    } catch (err) {
      setFailure(err);
    } finally {
      setBusy(false);
    }
  }, []);

  // Scanning a QR opens this page with the code in the address.
  useEffect(() => {
    if (urlCode && lastSubmitted.current !== urlCode) {
      lastSubmitted.current = urlCode;
      checkIn(urlCode);
    }
  }, [urlCode, checkIn]);

  const handleManual = (e) => {
    e.preventDefault();
    const code = manualCode.trim();
    if (!code) return;
    setSearchParams({}, { replace: true });
    lastSubmitted.current = code;
    checkIn(code);
    setManualCode("");
  };

  return (
    <div className="mx-auto max-w-md space-y-6 py-6">
      <div className="text-center">
        <FaQrcode className="mx-auto text-3xl text-primary-500" />
        <h1 className="mt-2 font-display text-2xl font-bold text-slate-800 dark:text-slate-100">{t("Check-in")}</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t("Scan a student's QR code with your phone camera to mark them as attended.")}
        </p>
      </div>

      {busy && (
        <div className="flex justify-center py-6">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary-500 border-t-transparent" />
        </div>
      )}

      {result && (
        <div
          className={`card-surface p-6 text-center ${
            result.alreadyCheckedIn ? "ring-2 ring-amber-300" : "ring-2 ring-emerald-300"
          }`}
          role="status"
        >
          <FaCheckCircle
            className={`mx-auto text-4xl ${result.alreadyCheckedIn ? "text-amber-500" : "text-emerald-500"}`}
          />
          <p className="mt-3 text-xl font-bold text-slate-800 dark:text-slate-100">{result.student.name}</p>
          {result.student.studentId && (
            <p className="text-sm text-slate-500 dark:text-slate-400">{result.student.studentId}</p>
          )}
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            {result.event.title} · {formatDate(result.event.date)}
          </p>
          <p
            className={`mt-3 text-sm font-semibold ${
              result.alreadyCheckedIn ? "text-amber-700 dark:text-amber-400" : "text-emerald-700 dark:text-emerald-400"
            }`}
          >
            {result.alreadyCheckedIn ? t("Already checked in earlier") : t("Checked in")}
          </p>
        </div>
      )}

      {error && (
        <div className="card-surface p-6 text-center ring-2 ring-rose-300" role="alert">
          <FaExclamationCircle className="mx-auto text-4xl text-rose-500" />
          <p className="mt-3 font-medium text-slate-800 dark:text-slate-100">{error}</p>
        </div>
      )}

      {log.length > 0 && (
        <section className="card-surface p-5" aria-labelledby="checkin-session">
          <h2 id="checkin-session" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {t("Checked in this session: {n}", { n: sessionCounts(log).checkedIn })}
          </h2>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-slate-800">
            {log.slice(0, 8).map((e) => (
              <li key={e.key} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">
                  {e.name}
                  {e.studentId ? <span className="text-slate-500 dark:text-slate-400"> · {e.studentId}</span> : null}
                </span>
                <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                  {new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
          {log.length > 8 && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("and {n} more", { n: log.length - 8 })}</p>}
        </section>
      )}

      <form onSubmit={handleManual} className="card-surface space-y-3 p-5">
        <label className="label-field" htmlFor="manual-code">{t("Or paste a code")}</label>
        <input
          id="manual-code"
          className="input-field"
          value={manualCode}
          onChange={(e) => setManualCode(e.target.value)}
          placeholder={t("Paste the code or the scanned link's code")}
        />
        <button
          type="submit"
          disabled={busy || !manualCode.trim()}
          className="w-full rounded-xl bg-primary-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-primary-600 disabled:opacity-50"
        >
          {t("Check in")}
        </button>
      </form>
    </div>
  );
}
