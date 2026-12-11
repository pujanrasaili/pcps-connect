# Changelog

What changed in PCPS Connect, newest first. This lists changes people notice; the full history is in `git log`.

## 11 December 2026: navigation hover

- **Better hover on the menu.** The links at the top of each page (Home, Clubs, Events, Contact) now draw a line under them that grows from the middle when you point at them or tab to them, and the page you are on keeps its line, so it is clear where you are even without the colour. It follows the reduced-motion setting.

## 6 December 2026: office hours

- **Office hours corrected.** The Contact page said the office is open 9:00 AM to 5:00 PM. It opens at 7:00 AM, so both the English and Nepali text now say 7:00 AM to 5:00 PM.
- **Tap to call.** The phone numbers on the Contact page and in the footer are now links, so on a phone one tap starts the call.

## 5 December 2026: plainer wording

- **Fewer long dashes.** Pop-up titles now read "Stats: Coding Club" instead of "Stats — Coding Club", and sentences that used a long dash in the middle now use a full stop or a comma ("No data yet. Register for an event to see your stats."). The same change is made in the Nepali text, the page description shown in search results and link previews, and the sample data used by the seed script. Only wording changed.

## 4 December 2026: a way back from the log in page

- **Not now, keep exploring.** Someone who presses Join Club without being logged in lands on the log in form with no way back except the browser button. The log in and sign up forms now have a link under them that returns to the page they came from (the club they were looking at), or to the home page if they opened the form directly. Switching between log in and sign up no longer adds a step to the browser history, so the link still returns to the original page.

## 3 December 2026: error messages follow the language

- **Messages switch language straight away.** Error messages such as "Failed to load users" were translated when the request failed, so switching language afterwards left the old language on screen. They are now translated when shown, on the admin pages, the certificate pages, the activity record, the check-in code and the club stats pop-up.
- **Code cleanup.** Nine "missing dependency" lint hints are gone, and the admin Users and Check-in pages now load through stable functions instead of ones re-created on every render. No visible change.
- **Admin code split.** The 740-line admin controller is now three files (users, events and registrations, reports and club leaders) behind the same routes. Nothing changes for anyone using the site.
- **Account code split.** The 630-line sign-in controller is now four files (sign-in and email checks, the account itself, passwords, and the pieces they share) behind the same routes.
- **Event form split out.** The add / edit event form is now its own component instead of 215 lines inside the Manage Events page. It looks and works the same.

## 1 December 2026: very long names

- **Long event categories and titles.** On event cards the category label (for example "Workshop, Technology, Career & Professional Growth") used to run under the date badge on small phones. It now stops with "…" and shows the full text when you hover or press on it. Very long event titles keep to three lines and very long club names wrap instead of being cut off. The same on the Dashboard: a very long club name in "You lead" or "Waiting for approval" no longer makes the page scroll sideways on a phone.

## 29 November 2026: the same filter pill on Clubs

- **"Only clubs I've joined"** on the Clubs page is now the same pill as the filters on Events, so the two pages feel alike.

## 29 November 2026: nicer filters on Events

- **Filter pills.** "Only events with spots left" and "Free events only" were small tick boxes. They are now pills that match the category buttons: outlined when off, filled blue with a tick when on, in light and dark mode. They are still real checkboxes underneath, so the keyboard and screen readers work as before, and on phones they are taller and easier to tap.

## 28 November 2026: honest messages when the server is slow

- **No more false "nothing here".** If the server is asleep or unreachable, the home, Clubs and Events pages now say "Couldn't load clubs." (or events) with a Try again button and a note that waking the server can take up to a minute. Before, the home page could say "No clubs yet", and the Clubs and Events pages showed a bare error with no way to retry.
- **No fake zeros.** If the college numbers (students, clubs, events) cannot be loaded, the home page leaves them out instead of showing 0.
- **Translated.** The "Couldn't load" messages on the Clubs and Events pages were English-only; they now follow the chosen language.

## 27 November 2026: easier scrolling

- **Back to top button.** On long pages a round arrow button appears at the bottom right once you have scrolled down. One tap takes you back to the menu. On phones it sits just above the bottom tab bar.
- **Home page with no upcoming events.** The "Upcoming Events" section used to be an empty gap when nothing was scheduled. It now says "No upcoming events yet", in English and Nepali.
- **Clearer empty lists.** When there are no clubs or events at all, the Clubs, Events and home pages now say "No clubs yet" or "No upcoming events yet" instead of "No clubs match your search" to someone who did not search. The home page's Featured Clubs section no longer leaves a blank gap either. A real search with no results still says nothing matches.

## 26 November 2026: logins no longer slow everyone down

- **Fewer random errors after quiet periods.** The server now keeps idle connections open slightly longer than Render's proxy does, which stops the occasional 502 on the first request after a pause. It also limits itself to 10 database connections (`MONGO_POOL_SIZE` to change) and gives up on an unreachable database after 10 seconds instead of 30.
- **Faster, fairer logins.** Checking a password is slow on purpose, and it used to freeze the whole server while it ran. With 30 people logging in at once, everyone else's pages waited about 4 seconds. The work now runs on background threads and only a couple of passwords are checked at a time, so the same rush leaves browsing at about 0.08 seconds. Existing passwords keep working.
- **Performance guide.** `docs/PERFORMANCE.md` records the measurements, what limits the app as it grows, and how to repeat the tests. `backend/scripts/loginRushTest.mjs` runs the login-rush test on your own computer.

## 24 November 2026: a new look, posters and faster switching

- **New look.** The colours now come from the college crest (PCPS blue and red) instead of the stock indigo and violet. Headings use Bricolage Grotesque and text uses Public Sans. The tilting cards, glowing blobs, wobbling logos and the fade-in on every section are gone, and the small labels above page headings were removed.
- **Club banners.** A club with no banner photo shows its initials on the banner.
- **PCPS Connect poster.** `/poster` makes a printable A4 poster with a QR code to the site, for notice boards and classrooms. It is linked at the bottom of the Help page.
- **Tab titles.** The tickets page, event posters, club posters and certificate pages now have proper tab titles. They used to say "Page not found" or keep the previous page's title.
- **Speed.** Browsers now remember the server's permission check for a day, so each click makes fewer round trips. On a fast connection the Nepali dictionary is fetched in the background, so switching language is instant.
- **Licence.** The project is released under the MIT licence.

## 22 and 23 November 2026: feedback questions and schedule clashes

- **Feedback questions.** Organisers can add up to three questions to an event's feedback form. Students answer them when they rate the event, and the answers appear in the attendee list and the CSV download.
- **Schedule clashes.** A student who is already registered for something at the same time sees a warning on the event, on its card and on the Dashboard. A club leader is warned when they schedule two of the club's own events at the same time.
- **Reminders.** Event reminders go out twice a day, at 8:45 am and 2:45 pm Nepal time.
- **Project guides.** Added the handover guide, the contributing guide, the security policy, and issue and pull request templates.
- **Backend checks.** The backend now has a lint step that runs in CI before the tests.

## 19 to 21 November 2026: sign-up answers

- Students can change their own sign-up answers, including on the waitlist.
- An organiser can see which students still owe an answer to a new required question, and remind them.
- Sign-up answers appear in the confirmation email and the sign-in sheet, and attendees can be searched by an answer.
- "Copy emails" in the attendees window, an Events button for each club on My Clubs, and a date range for the attendance report.
- Events refresh when a tab that has been idle for a long time is reopened.
- Printouts leave out the menus, footer and banners.
- Upgraded to Express 5 and Tailwind CSS 4.

## 18 November 2026 and earlier: sponsors, alumni and campus venues

- Event sponsors with links, alumni listings on club and profile pages, and a list of campus venues with directions in calendar links.
- New Help answers, with Nepali drafts for all new text.
- Safety-net tests that check the API documentation, the audit log labels and the backup against the code.

## July to October 2026: the first version

Built from the initial setup on 11 July 2026: clubs, events, registration with a waitlist, check-in by QR code, certificates, notifications, the admin area, English and Nepali, and the tests and deployment that go with them.
