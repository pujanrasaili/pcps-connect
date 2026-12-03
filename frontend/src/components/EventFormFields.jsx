import { useLang } from "../context/LanguageContext";
import Button from "./Button";

// The fields of the add / edit event form (the admin and club-leader pages put
// them inside their own <form> and pop-up). It only shows the values it is
// given and reports changes; saving is the page's job.
export default function EventFormFields({
  form,
  setForm,
  onChange: handleChange,
  onImageChange,
  clubs,
  allClubs,
  venues,
  categoryOptions,
  formOverlap,
  editingEvent,
  duplicatedFrom,
  leaderMode,
  saving,
}) {
  const { t } = useLang();
  return (
    <>
          {duplicatedFrom && (
            <p className="rounded-lg bg-primary-50 px-3 py-2 text-sm text-primary-700 dark:bg-primary-900/30 dark:text-primary-300">
              {t("Copied from “{title}”. Choose the new date & time, and an image if you want one.", { title: duplicatedFrom.title })}
            </p>
          )}
          <div>
            <label className="label-field" htmlFor="ev-title">{t("Event title")}</label>
            <input data-autofocus id="ev-title" name="title" maxLength={150} className="input-field" value={form.title} onChange={handleChange} required />
          </div>
          <div>
            <label className="label-field" htmlFor="ev-description">{t("Description")}</label>
            <textarea id="ev-description" name="description" rows={3} maxLength={5000} className="input-field resize-none" value={form.description} onChange={handleChange} required />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-field" htmlFor="ev-date">{t("Date & time")}</label>
              <input id="ev-date" name="date" type="datetime-local" className="input-field" value={form.date} onChange={handleChange} required />
            </div>
            <div>
              <label className="label-field" htmlFor="ev-location">{t("Location")}</label>
              <input id="ev-location" name="location" maxLength={200} className="input-field" value={form.location} onChange={handleChange} required list="ev-venues" />
              <datalist id="ev-venues">
                {venues.map((v) => (
                  <option key={v._id} value={v.name} />
                ))}
              </datalist>
            </div>
          </div>
          <div>
            <label className="label-field" htmlFor="ev-end">{t("Ends at (optional)")}</label>
            <input
              id="ev-end"
              name="endDate"
              type="datetime-local"
              className="input-field"
              value={form.endDate}
              min={form.date || undefined}
              onChange={handleChange}
              aria-describedby="ev-end-hint"
            />
            <p id="ev-end-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t("Shown as “10:00 AM – 12:00 PM” and used as the length in calendar invites. Leave blank and calendars assume 2 hours.")}
            </p>
          </div>
          {formOverlap && (
            <p className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-300 sm:col-span-2" role="status" data-testid="club-overlap">
              {t("This club already has {title} at that time. Members can't attend both. You can still save.", { title: formOverlap.title })}
            </p>
          )}
          <div>
            <label className="label-field" htmlFor="ev-deadline">{t("Registration closes (optional)")}</label>
            <input
              id="ev-deadline"
              name="registrationDeadline"
              type="datetime-local"
              className="input-field"
              value={form.registrationDeadline}
              max={form.date || undefined}
              onChange={handleChange}
              aria-describedby="ev-deadline-hint"
            />
            <p id="ev-deadline-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t("After this time nobody new can register or join the waitlist. Leave blank to keep registration open until the event.")}
            </p>
          </div>
          {!editingEvent && (
            <div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-field" htmlFor="ev-repeat">{t("Repeat")}</label>
                  <select id="ev-repeat" name="repeat" className="input-field" value={form.repeat} onChange={handleChange} aria-describedby="ev-repeat-hint">
                    <option value="none">{t("Does not repeat")}</option>
                    <option value="weekly">{t("Every week")}</option>
                    <option value="biweekly">{t("Every two weeks")}</option>
                  </select>
                </div>
                {form.repeat !== "none" && (
                  <div>
                    <label className="label-field" htmlFor="ev-repeat-count">{t("Number of events (2-12)")}</label>
                    <input
                      id="ev-repeat-count"
                      name="repeatCount"
                      type="number"
                      min="2"
                      max="12"
                      className="input-field"
                      value={form.repeatCount}
                      onChange={handleChange}
                      required
                    />
                  </div>
                )}
              </div>
              <p id="ev-repeat-hint" className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {form.repeat === "none"
                  ? t("For a regular meetup, choose how often it repeats and you get all the dates in one go.")
                  : t("Creates {n} separate events at the same time, starting on the date above. Each has its own seats and sign-ups, and you can edit or delete them one by one. Club members are emailed about the first one only.", { n: Number(form.repeatCount) || t("that many") })}
              </p>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="label-field" htmlFor="ev-capacity">{t("Capacity")}</label>
              <input id="ev-capacity" name="capacity" type="number" min="1" className="input-field" value={form.capacity} onChange={handleChange} required />
            </div>
            <div>
              <label className="label-field" htmlFor="ev-category">{t("Category")}</label>
              <input id="ev-category" name="category" maxLength={50} list="ev-category-options" className="input-field" value={form.category} onChange={handleChange} placeholder={t("Technology, Workshop...")} />
              {/* Suggest the categories already in use, so students who follow a topic aren't missed by a spelling variant. */}
              <datalist id="ev-category-options">
                {categoryOptions.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="label-field" htmlFor="ev-price">{t("Price")}</label>
              <input id="ev-price" name="price" maxLength={50} className="input-field" value={form.price} onChange={handleChange} placeholder={t("Free or NPR 200")} />
            </div>
          </div>
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
            <input
              type="checkbox"
              name="requiresApproval"
              checked={form.requiresApproval}
              onChange={handleChange}
              className="mt-0.5 h-4 w-4 shrink-0 rounded-sm border-slate-300 text-primary-500"
            />
            <span className="text-sm">
              <span className="font-medium text-slate-800 dark:text-slate-100">{t("Approve each person who joins")}</span>
              <span className="block text-slate-600 dark:text-slate-400">
                {t("Students send a request instead of being confirmed straight away. A seat is held for each request, and you approve or decline them from the attendee list.")}
              </span>
            </span>
          </label>
          {!editingEvent && duplicatedFrom && (duplicatedFrom.volunteerRoles || []).length > 0 && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <input
                type="checkbox"
                name="copyRoles"
                checked={form.copyRoles}
                onChange={handleChange}
                className="mt-0.5 h-4 w-4 shrink-0 rounded-sm border-slate-300 text-primary-500"
              />
              <span className="text-sm">
                <span className="font-medium text-slate-800 dark:text-slate-100">{t("Copy the volunteer roles")}</span>
                <span className="block text-slate-600 dark:text-slate-400">
                  {t("{roles} come across with the same number of places and no sign-ups.", { roles: duplicatedFrom.volunteerRoles.map((r) => r.name).join(", ") })}
                </span>
              </span>
            </label>
          )}
          <div>
            <label className="label-field" htmlFor="ev-club">{leaderMode ? t("Hosting club") : t("Hosting club (optional)")}</label>
            <select id="ev-club" name="club" className="input-field" value={form.club} onChange={handleChange} required={leaderMode}>
              {!leaderMode && <option value="">{t("No club")}</option>}
              {/* A co-host's leader editing the event still sees the main club it belongs to. */}
              {(leaderMode && form.club && !clubs.some((c) => c._id === form.club)
                ? [...clubs, ...allClubs.filter((c) => c._id === form.club)]
                : clubs
              ).map((c) => (
                <option key={c._id} value={c._id}>{c.name}</option>
              ))}
            </select>
            {!leaderMode && form.club && (
              <fieldset className="mt-3">
                <legend className="label-field">{t("Co-hosting clubs (optional, up to 2)")}</legend>
                <div className="mt-1 grid gap-1 sm:grid-cols-2">
                  {allClubs
                    .filter((c) => c._id !== form.club)
                    .map((c) => {
                      const checked = form.coHosts.includes(c._id);
                      return (
                        <label key={c._id} className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={!checked && form.coHosts.length >= 2}
                            onChange={() =>
                              setForm((f) => ({ ...f, coHosts: checked ? f.coHosts.filter((id) => id !== c._id) : [...f.coHosts, c._id] }))
                            }
                          />
                          {c.name}
                        </label>
                      );
                    })}
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">{t("Their leaders can manage this event too.")}</p>
              </fieldset>
            )}
            {!editingEvent && form.club && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                {t("Members of this club will be emailed when you create the event.")}
              </p>
            )}
          </div>
          <div>
            <label className="label-field" htmlFor="ev-image">{t("Event image")} {editingEvent && t("(leave blank to keep current)")}</label>
            <input
              id="ev-image"
              type="file"
              accept="image/*"
              onChange={(e) => onImageChange(e.target.files?.[0] || null)}
              className="input-field file:mr-3 file:rounded-lg file:border-0 file:bg-primary-50 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-primary-600 dark:file:bg-primary-900/30 dark:file:text-primary-300"
            />
          </div>
          <Button type="submit" className="w-full" disabled={saving}>
            {saving ? t("Saving...") : editingEvent ? t("Save changes") : t("Create event")}
          </Button>
    </>
  );
}
