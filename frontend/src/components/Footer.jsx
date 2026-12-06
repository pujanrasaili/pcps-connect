import { Link } from "react-router-dom";
import {
  FaFacebook,
  FaInstagram,
  FaYoutube,
  FaGlobe,
  FaMapMarkerAlt,
  FaPhoneAlt,
} from "react-icons/fa";
import { FaTiktok } from "react-icons/fa6";
import { useLang } from "../context/LanguageContext";
import logo from "../assets/images/pcps-logo.webp";

const SOCIAL_LINKS = [
  { Icon: FaFacebook, href: "https://www.facebook.com/patancollege", label: "Facebook" },
  { Icon: FaInstagram, href: "https://www.instagram.com/pcpscollege/", label: "Instagram" },
  { Icon: FaTiktok, href: "https://www.tiktok.com/@pcps_college", label: "TikTok" },
  { Icon: FaYoutube, href: "https://www.youtube.com/@pcpscollege", label: "YouTube" },
  { Icon: FaGlobe, href: "https://patancollege.edu.np/", label: "College website" },
];

export default function Footer() {
  const year = new Date().getFullYear();
  const { t } = useLang();

  return (
    <footer className="print:hidden border-t border-slate-100 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="container-page grid grid-cols-1 gap-6 py-8 sm:grid-cols-2 sm:gap-10 sm:py-14 lg:grid-cols-4">
        <div>
          <img src={logo} alt="PCPS College" width="429" height="160" loading="lazy" decoding="async" className="h-10 w-auto" />
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
            {t("Empowering students of Patan College of Professional Studies to learn, lead, and grow through clubs and events.")}
          </p>
          <div className="mt-5 flex gap-3">
            {SOCIAL_LINKS.map(({ Icon, href, label }) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(label)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition-colors hover:bg-primary-500 hover:text-white dark:bg-slate-800 dark:text-slate-400"
              >
                <Icon className="text-sm" />
              </a>
            ))}
          </div>
        </div>

        <div className="hidden sm:block">
          <h2 className="font-display font-semibold text-slate-800 dark:text-slate-100">
            {t("Quick Links")}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
            {[
              ["Home", "/"],
              ["Clubs", "/clubs"],
              ["Events", "/events"],
              ["Dashboard", "/dashboard"],
              ["Contact", "/contact"],
            ].map(([label, to]) => (
              <li key={to}>
                <Link to={to} className="hover:text-primary-500 transition-colors">
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="hidden sm:block">
          <h2 className="font-display font-semibold text-slate-800 dark:text-slate-100">
            {t("Account")}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
            {[
              ["Login", "/login"],
              ["Register", "/register"],
              ["Forgot Password", "/forgot-password"],
              ["Profile", "/profile"],
              ["Settings", "/settings"],
              ["Help & FAQ", "/help"],
              ["Terms of Use", "/terms"],
              ["Privacy Policy", "/privacy"],
            ].map(([label, to]) => (
              <li key={to}>
                <Link to={to} className="hover:text-primary-500 transition-colors">
                  {t(label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* On a phone the tab bar already reaches the main pages, so the footer is
            cut down to the few links people actually look for down here. */}
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-slate-600 dark:text-slate-300 sm:hidden">
          {[
            ["Help & FAQ", "/help"],
            ["Contact", "/contact"],
            ["Terms of Use", "/terms"],
            ["Privacy Policy", "/privacy"],
          ].map(([label, to]) => (
            <li key={to}>
              <Link to={to} className="inline-flex min-h-10 items-center">
                {t(label)}
              </Link>
            </li>
          ))}
        </ul>

        <div>
          <h2 className="font-display font-semibold text-slate-800 dark:text-slate-100">
            {t("Contact")}
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-slate-500 dark:text-slate-400">
            <li className="flex items-start gap-2.5">
              <FaMapMarkerAlt className="mt-0.5 shrink-0 text-primary-500" />
              {t("PCPS College, Kandevatasthan, Lalitpur, Nepal")}
            </li>
            <li className="flex items-center gap-2.5">
              <FaPhoneAlt className="shrink-0 text-primary-500" />
              <a href="tel:015181198" className="hit-v hover:underline">
                01-5181198
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-100 py-5 text-center text-xs text-slate-500 dark:text-slate-400 dark:border-slate-800">
        © {year} {t("Patan College of Professional Studies. PCPS Connect: Club & Event Management System.")}
      </div>
    </footer>
  );
}
