import { FaCheck } from "react-icons/fa";

// An on/off filter shown as a pill, like the category buttons beside it. A real
// checkbox sits underneath (hidden visually) so keyboards, screen readers and
// the browser's own form behaviour all keep working.
export default function FilterToggle({ checked, onChange, icon: Icon, children }) {
  return (
    <label className="group inline-flex cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors group-hover:border-primary-400 peer-checked:border-primary-600 peer-checked:bg-primary-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary-500 sm:py-1.5 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:peer-checked:border-primary-500 dark:peer-checked:bg-primary-600"
      >
        {checked ? <FaCheck className="text-xs" aria-hidden="true" /> : Icon && <Icon className="text-xs text-slate-500 dark:text-slate-400" aria-hidden="true" />}
        {children}
      </span>
    </label>
  );
}
