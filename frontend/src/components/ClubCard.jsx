import { FaUsers, FaArrowRight, FaHeart, FaRegHeart, FaCheck, FaPlus } from "react-icons/fa";
import { useClubMembership } from "../context/ClubMembershipContext";
import { useRequireAuth } from "../hooks/useRequireAuth";
import { getClubIcon } from "../utils/iconMap";
import { resolveUploadUrl } from "../services/api";
import { useLang } from "../context/LanguageContext";
import SafeImage from "./SafeImage";
import { joinButtonState } from "../utils/clubJoinState";
import { initialsOf } from "../utils/initials";

export default function ClubCard({ club, onView }) {
  const Icon = getClubIcon(club.icon);
  const { isJoined, isPending, isFavorite, toggleJoin, toggleFavorite } = useClubMembership();
  const requireAuth = useRequireAuth();
  const { t } = useLang();
  const joined = isJoined(club._id);
  const join = joinButtonState({ club, joined, pending: isPending(club._id) });
  const favorite = isFavorite(club._id);

  return (
    <div
      className="group card-surface overflow-hidden transition-shadow duration-300 hover:shadow-soft"
    >
      <div className="relative h-40 overflow-hidden bg-slate-100 dark:bg-slate-800">
        <SafeImage
          src={resolveUploadUrl(club.image, 800)}
          alt={t("{name} banner", { name: club.name })}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-linear-to-t from-slate-900/55 via-slate-900/0 to-transparent" />
        {!club.image && (
          <span
            aria-hidden="true"
            data-testid="club-cover-initials"
            className="pointer-events-none absolute inset-0 flex items-center justify-center font-display text-7xl font-extrabold tracking-tight text-white/25"
          >
            {initialsOf(club.name)}
          </span>
        )}
        <div className="absolute bottom-3 left-4 flex h-11 w-11 items-center justify-center rounded-xl bg-white/95 dark:bg-slate-900/95 text-primary-600 shadow-md">
          <Icon className="text-xl" />
        </div>
        <span className="badge absolute left-3 top-3 bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200">
          {t(club.category)}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation();
            requireAuth(() => toggleFavorite(club._id));
          }}
          aria-label={favorite ? t("Remove from favorite club") : t("Set as favorite club")}
          aria-pressed={favorite}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 dark:bg-slate-900/95 text-rose-500 shadow-md transition-transform hover:scale-110"
        >
          {favorite ? <FaHeart /> : <FaRegHeart />}
        </button>
      </div>
      <div className="p-5">
        <h3 className="font-display text-lg font-semibold text-slate-800 wrap-anywhere dark:text-slate-100">
          {club.name}
        </h3>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 line-clamp-2">
          {club.description}
        </p>
        <div className="mt-4 flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            <FaUsers className="shrink-0 text-primary-500" /> {typeof club.memberCount === "number" ? (club.memberCount === 1 ? t("1 member") : t("{n} members", { n: club.memberCount })) : t(club.category)}
          </span>
          <button
            onClick={() => onView?.(club)}
            className="hit-v flex items-center gap-1 text-sm font-semibold text-primary-600 dark:text-primary-300 hover:gap-2 transition-all"
          >
            {t("View")} <FaArrowRight className="text-xs" />
          </button>
        </div>
        <button
          onClick={() => requireAuth(() => toggleJoin(club._id))}
          className={`mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
            joined
              ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-400"
              : join.kind === "pending"
                ? "bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-900/30 dark:text-amber-300"
                : "bg-primary-50 text-primary-600 hover:bg-primary-100 dark:bg-primary-900/30 dark:text-primary-300"
          }`}
          title={join.hint ? t(join.hint) : undefined}
        >
          {joined || join.kind === "pending" ? (
            <>
              <FaCheck className="text-xs" /> {t(join.label)}
            </>
          ) : (
            <>
              <FaPlus className="text-xs" /> {t(join.label)}
            </>
          )}
        </button>
      </div>
    </div>
  );
}
