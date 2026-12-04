import PasswordInput from "../components/PasswordInput";
import { useState } from "react";
import { Link } from "react-router-dom";
import { FaUser, FaEnvelope, FaIdCard } from "react-icons/fa";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useLang } from "../context/LanguageContext";
import Button from "../components/Button";
import KeepExploring from "../components/KeepExploring";
import RegistrationDone from "../components/RegistrationDone";
import logo from "../assets/images/pcps-shield.webp";

export default function Register() {
  const { register } = useAuth();
  const toast = useToast();
  const { t } = useLang();
  const [form, setForm] = useState({
    name: "",
    email: "",
    studentId: "",
    password: "",
    confirmPassword: "",
    agree: false,
  });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [submitError, setSubmitError] = useState("");

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = "Full name is required.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      next.email = "Enter a valid email address.";
    } else if (!form.email.toLowerCase().endsWith("@patancollege.edu.np")) {
      next.email = "Registration is limited to PCPS email addresses (@patancollege.edu.np).";
    }
    if (!form.studentId.trim()) next.studentId = "Student ID is required.";
    if (form.password.length < 8) next.password = "Password must be at least 8 characters.";
    if (form.password !== form.confirmPassword) next.confirmPassword = "Passwords do not match.";
    if (!form.agree) next.agree = "You must accept the terms to continue.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setSubmitError("");
    const result = await register(form);
    setSubmitting(false);

    if (!result.ok) {
      // Also shown on the page: a pop-up alone is easy to miss.
      setSubmitError(result.message);
      toast.error(result.message);
      return;
    }

    // Every fresh account needs email verification (and then admin
    // approval) before it can log in -- so registration never lands someone
    // straight in the dashboard. A full-page confirmation (not just a pop-up)
    // makes it unmistakable that the account now exists.
    setDone({ email: form.email.trim(), emailSent: result.emailSent });
    window.scrollTo?.({ top: 0 });
  };

  if (done) return <RegistrationDone email={done.email} emailSent={done.emailSent} />;

  return (
    <div className="section-y flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <img src={logo} alt="PCPS" className="mx-auto h-16 w-auto rounded-xl" style={{ transformStyle: "preserve-3d" }} />
          <h1 className="mt-4 font-display text-2xl font-bold text-slate-800 dark:text-slate-100">
            {t("Create your account")}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {t("Join clubs and register for events at PCPS")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="card-surface space-y-4 p-6 sm:p-8" noValidate>
          <div>
            <label htmlFor="reg-name" className="label-field">{t("Full name")}</label>
            <div className="relative">
              <FaUser className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
              <input
                id="reg-name" aria-invalid={errors.name ? "true" : undefined} aria-describedby={errors.name ? "reg-name-error" : undefined}
                name="name"
                autoComplete="name"
                maxLength={80}
                className="input-field"
                style={{ paddingLeft: "2.75rem" }}
                placeholder={t("Your full name")}
                value={form.name}
                onChange={handleChange}
              />
            </div>
            {errors.name && <p id="reg-name-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(errors.name)}</p>}
          </div>

          <div>
            <label htmlFor="reg-email" className="label-field">{t("Email address")}</label>
            <div className="relative">
              <FaEnvelope className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
              <input
                id="reg-email" aria-invalid={errors.email ? "true" : undefined} aria-describedby={errors.email ? "reg-email-error" : undefined}
                name="email"
                autoComplete="email"
                type="email" autoCapitalize="none" spellCheck={false}
                className="input-field"
                style={{ paddingLeft: "2.75rem" }}
                placeholder="you@patancollege.edu.np"
                value={form.email}
                onChange={handleChange}
              />
            </div>
            {errors.email ? (
              <p id="reg-email-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(errors.email)}</p>
            ) : (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("Must be a PCPS email address (@patancollege.edu.np)")}</p>
            )}
          </div>

          <div>
            <label htmlFor="reg-id" className="label-field">{t("Student ID")}</label>
            <div className="relative">
              <FaIdCard className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400" />
              <input
                id="reg-id" aria-invalid={errors.studentId ? "true" : undefined} aria-describedby={errors.studentId ? "reg-id-error" : undefined}
                name="studentId"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={30}
                className="input-field"
                style={{ paddingLeft: "2.75rem" }}
                placeholder="PCPS-BIT-2026-XXX"
                value={form.studentId}
                onChange={handleChange}
              />
            </div>
            {errors.studentId && <p id="reg-id-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(errors.studentId)}</p>}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="reg-password" className="label-field">{t("Password")}</label>
              <PasswordInput icon id="reg-password" aria-invalid={errors.password ? "true" : undefined} aria-describedby={errors.password ? "reg-password-error" : undefined} name="password" maxLength={72} placeholder="••••••••" value={form.password} onChange={handleChange} autoComplete="new-password" />
              {errors.password ? (
                <p id="reg-password-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(errors.password)}</p>
              ) : (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("At least 8 characters.")}</p>
              )}
            </div>
            <div>
              <label htmlFor="reg-confirm" className="label-field">{t("Confirm")}</label>
              <PasswordInput icon id="reg-confirm" aria-invalid={errors.confirmPassword ? "true" : undefined} aria-describedby={errors.confirmPassword ? "reg-confirm-error" : undefined} name="confirmPassword" maxLength={72} placeholder="••••••••" value={form.confirmPassword} onChange={handleChange} autoComplete="new-password" />
              {errors.confirmPassword && <p id="reg-confirm-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{t(errors.confirmPassword)}</p>}
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              name="agree"
              aria-invalid={errors.agree ? "true" : undefined}
              aria-describedby={errors.agree ? "reg-agree-error" : undefined}
              checked={form.agree}
              onChange={handleChange}
              className="mt-1 h-4 w-4 rounded-sm border-slate-300 text-primary-600 focus:ring-primary-400"
            />
            <span>
            {t("I agree to the PCPS Connect")}{" "}
            <Link to="/terms" target="_blank" className="font-medium text-primary-600 dark:text-primary-300 underline underline-offset-2">
              {t("terms of use")}
            </Link>{" "}
            {t("and")}{" "}
            <Link to="/privacy" target="_blank" className="font-medium text-primary-600 dark:text-primary-300 underline underline-offset-2">
              {t("privacy policy")}
            </Link>
            .
            </span>
          </label>
          {errors.agree && <p id="reg-agree-error" role="alert" className="text-xs text-rose-600 dark:text-rose-400">{t(errors.agree)}</p>}

          {submitError && (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/20 dark:text-rose-300">
              {submitError}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? t("Creating account...") : t("Create account")}
          </Button>

          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            {t("Already have an account?")}{" "}
            <Link to="/login" replace className="font-semibold text-primary-600 dark:text-primary-300">
              {t("Log in")}
            </Link>
          </p>
          <KeepExploring />
        </form>
      </div>
    </div>
  );
}
