import { useNavigate, useLocation } from "react-router-dom";
import { useLang } from "../context/LanguageContext";

// Shown under the log in and sign up forms for someone who opened them by
// pressing Join Club (or similar) and would rather keep looking around. It
// goes back to the page they came from, or to the home page when the form was
// opened directly.
export default function KeepExploring() {
  const { t } = useLang();
  const navigate = useNavigate();
  const location = useLocation();
  const cameFromThisSite = location.key !== "default";

  return (
    <button
      type="button"
      onClick={() => (cameFromThisSite ? navigate(-1) : navigate("/"))}
      className="hit-v mx-auto mt-1 block text-sm text-slate-600 underline-offset-2 hover:underline dark:text-slate-400"
    >
      {cameFromThisSite ? t("Not now, keep exploring") : t("Go to the home page")}
    </button>
  );
}
