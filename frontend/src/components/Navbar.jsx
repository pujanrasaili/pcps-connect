import { useState, useEffect, useRef } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  FaBars,
  FaTimes,
  FaMoon,
  FaSun,
  FaUserCircle,
  FaSignOutAlt,
  FaTachometerAlt,
  FaCog,
  FaSearch,
} from "react-icons/fa";
import { useTheme } from "../context/ThemeContext";
import { useLang } from "../context/LanguageContext";
import LanguageToggle from "./LanguageToggle";
import { useAuth } from "../context/AuthContext";
import { useLedClubs } from "../hooks/useLedClubs";
import SearchDialog from "./SearchDialog";
import NotificationBell from "./NotificationBell";
import Avatar from "./Avatar";
import { useMediaQuery } from "../hooks/useMediaQuery";
import logo from "../assets/images/pcps-logo.webp";

const BASE_NAV_LINKS = [
  { to: "/", label: "Home" },
  { to: "/clubs", label: "Clubs" },
  { to: "/events", label: "Events" },
  { to: "/contact", label: "Contact" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const menuRef = useRef(null);
  const { theme, toggleTheme } = useTheme();
  const { t } = useLang();
  const { isAuthenticated, user, logout } = useAuth();
  const isDesktop = useMediaQuery("(min-width: 768px)");
  const { clubs: ledClubs } = useLedClubs();
  const navigate = useNavigate();

  const navLinks = isAuthenticated
    ? [
        ...BASE_NAV_LINKS,
        { to: "/dashboard", label: "Dashboard" },
        ...(user?.role === "admin"
          ? [{ to: "/admin", label: "Admin" }]
          : ledClubs.length > 0
            ? [{ to: "/admin/events", label: "Manage" }]
            : []),
      ]
    : BASE_NAV_LINKS;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Pressing "/" (when not typing somewhere) opens the site search.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target;
      if (t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      setSearchOpen(true);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Closes the account dropdown on any click outside it -- relying on
  // onMouseLeave alone meant clicking elsewhere on the page without first
  // moving the cursor off the menu's bounding box left it stuck open.
  useEffect(() => {
    if (!menuOpen) return;
    const onClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => e.key === "Escape" && setMenuOpen(false);
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    navigate("/login");
  };

  // The line under a link grows from the middle on hover and stays under the
  // page you are on, so the current page is shown by more than colour.
  const linkClass = ({ isActive }) =>
    `relative py-1.5 text-sm font-medium transition-colors hover:text-primary-600 dark:hover:text-primary-200 after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:origin-center after:rounded-full after:bg-primary-500 after:transition-transform after:duration-200 hover:after:scale-x-100 focus-visible:after:scale-x-100 ${
      isActive
        ? "text-primary-600 dark:text-primary-300 after:scale-x-100"
        : "text-slate-600 dark:text-slate-300 after:scale-x-0"
    }`;

  return (
    <header
      className={`print:hidden sticky top-0 z-40 border-b transition-all duration-300 ${
        scrolled
          ? "border-slate-100 dark:border-white/10 bg-white/90 dark:bg-slate-950/90 shadow-card backdrop-blur-sm"
          : "border-transparent dark:border-white/5 bg-white/60 dark:bg-slate-950/60 backdrop-blur-sm"
      }`}
    >
      <nav aria-label={t("Main")} className="container-page flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2">
          <img src={logo} alt="PCPS College" width="429" height="160" className="h-9 w-auto" />
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <NavLink key={link.to} to={link.to} className={linkClass} end={link.to === "/"}>
              {t(link.label)}
            </NavLink>
          ))}
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <button
            onClick={() => setSearchOpen(true)}
            aria-label={t("Search clubs and events")}
            title={t("Search (press /)")}
            className="rounded-full p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <FaSearch />
          </button>
          {isAuthenticated && isDesktop && <NotificationBell />}
          <LanguageToggle />
          <button
            onClick={toggleTheme}
            aria-label={t("Toggle dark mode")}
            className="rounded-full p-2 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {theme === "dark" ? <FaSun /> : <FaMoon />}
          </button>

          {isAuthenticated ? (
            <div className="relative" ref={menuRef}>
              <button
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-full border border-slate-200 dark:border-slate-700 py-1 pl-1 pr-3 hover:border-primary-300 transition-colors"
              >
                <Avatar user={user} className="h-7 w-7" />
                <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {user?.name?.split(" ")[0]}
                </span>
              </button>
              {menuOpen && (
                <div className="absolute right-0 mt-2 w-52 card-surface p-2 animate-fade-in">
                  <Link
                    to="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FaTachometerAlt /> {t("Dashboard")}
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FaUserCircle /> {t("Profile")}
                  </Link>
                  <Link
                    to="/settings"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <FaCog /> {t("Settings")}
                  </Link>
                  <hr className="my-1 border-slate-100 dark:border-slate-800" />
                  <button
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-rose-700 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-900/20"
                  >
                    <FaSignOutAlt /> {t("Log out")}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Link to="/login" className="btn-ghost">
                {t("Log in")}
              </Link>
              <Link to="/register" className="btn-primary">
                {t("Sign up")}
              </Link>
            </div>
          )}
        </div>

        <div className="flex items-center md:hidden">
          <button
            onClick={() => setSearchOpen(true)}
            aria-label={t("Search clubs and events")}
            className="flex h-11 w-10 items-center justify-center rounded-full text-slate-500 dark:text-slate-400"
          >
            <FaSearch />
          </button>
          {isAuthenticated && !isDesktop && <NotificationBell />}
          <LanguageToggle />
          <button
            onClick={toggleTheme}
            aria-label={t("Toggle dark mode")}
            className="flex h-11 w-10 items-center justify-center rounded-full text-slate-500 dark:text-slate-400"
          >
            {theme === "dark" ? <FaSun /> : <FaMoon />}
          </button>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={t("Toggle navigation menu")}
            aria-expanded={open}
            className="flex h-11 w-10 items-center justify-center rounded-full text-slate-600 dark:text-slate-300"
          >
            {open ? <FaTimes className="text-xl" /> : <FaBars className="text-xl" />}
          </button>
        </div>
      </nav>

      {open && (
        <div className="md:hidden border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 animate-slide-up">
          <div className="container-page flex flex-col gap-1 py-4">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? "bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300"
                      : "text-slate-600 dark:text-slate-300"
                  }`
                }
                end={link.to === "/"}
              >
                {t(link.label)}
              </NavLink>
            ))}
            <hr className="my-2 border-slate-100 dark:border-slate-800" />
            {isAuthenticated ? (
              <>
                <NavLink to="/profile" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                  {t("Profile")}
                </NavLink>
                <NavLink to="/settings" onClick={() => setOpen(false)} className="rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 dark:text-slate-300">
                  {t("Settings")}
                </NavLink>
                <button
                  onClick={() => {
                    setOpen(false);
                    handleLogout();
                  }}
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-rose-600 dark:text-rose-400"
                >
                  {t("Log out")}
                </button>
              </>
            ) : (
              <div className="flex gap-3 px-3 pt-1">
                <Link to="/login" onClick={() => setOpen(false)} className="btn-outline flex-1">
                  {t("Log in")}
                </Link>
                <Link to="/register" onClick={() => setOpen(false)} className="btn-primary flex-1">
                  {t("Sign up")}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      <SearchDialog isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </header>
  );
}
