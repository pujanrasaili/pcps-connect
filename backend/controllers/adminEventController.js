const { destroyEventPhotos } = require("../utils/eventPhotoCleanup");
const User = require("../models/User");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const Club = require("../models/Club");
const { notifyClubAnnouncement } = require("../utils/notifyClubMembers");
const { canManageEvent, canManageClub } = require("../utils/clubAccess");
const WaitlistEntry = require("../models/WaitlistEntry");
const EventQuestion = require("../models/EventQuestion");
const EventVolunteer = require("../models/EventVolunteer");
const { promoteFromWaitlist } = require("../utils/waitlist");
const { recordAudit } = require("../utils/audit");
const { verifyCheckInCode } = require("../utils/checkInCode");
const { safeError } = require("../utils/errorMessage");
const { parseCapacity, capacityConflict } = require("../utils/eventCapacity");
const { notifyEventRescheduled, notifyEventCancelled, notifyEventAnnouncement } = require("../utils/notifyRegistrants");
const { validateEventFields, cleanCategory } = require("../utils/eventInput");
const { parseEndDate, shiftedEnd } = require("../utils/eventEnd");
const { pushNotifications } = require("../utils/inApp");
const { parseFlag } = require("../utils/eventFlags");
const { sendRegistrationConfirmation, sendRequestDeclined } = require("../utils/registrationEmails");

const FORBIDDEN = { message: "Access denied: insufficient permissions" };

// GET /api/admin/events
async function getAllEventsAdmin(req, res) {
  try {
    const events = await Event.find().populate("createdBy", "name email");
    res.status(200).json({ events });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch events") });
  }
}

// GET /api/admin/events/:id
async function getEventByIdAdmin(req, res) {
  try {
    const event = await Event.findById(req.params.id).populate("createdBy", "name email");
    if (!event) return res.status(404).json({ message: "Event not found" });
    res.status(200).json({ event });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch event") });
  }
}

// PUT /api/admin/events/:id  (no ownership check, admin overrides)
async function updateEventAdmin(req, res) {
  try {
    // Fetched separately (rather than findByIdAndUpdate in one step) so
    // there's an old date/location to compare the saved result against, to
    // know whether registrants need telling.
    const existing = await Event.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Event not found" });
    const inputError = validateEventFields(req.body);
    if (inputError) return res.status(400).json({ message: inputError });
    const oldDate = existing.date;
    const oldLocation = existing.location;

    // Whitelisted rather than passing req.body straight through: otherwise a
    // request could overwrite createdBy (reassigning ownership), and the
    // capacity value skipped the validation the creator-facing route does.
    const updates = {};
    for (const field of ["title", "description", "date", "location", "category", "price", "image"]) {
      if (req.body[field] !== undefined) updates[field] = field === "category" ? cleanCategory(req.body[field]) : req.body[field];
    }
    const requiresApproval = parseFlag(req.body.requiresApproval);
    if (requiresApproval !== undefined) updates.requiresApproval = requiresApproval;
    // End time: checked against the start after this edit; if only the start
    // moved, the end moves with it so the length stays the same.
    const newStart = updates.date !== undefined ? updates.date : existing.date;
    if (req.body.endDate !== undefined) {
      const end = parseEndDate(req.body.endDate, newStart);
      if (end.error) return res.status(400).json({ message: end.error });
      updates.endDate = end.value;
    } else if (existing.endDate && updates.date !== undefined && new Date(updates.date).getTime() !== new Date(oldDate).getTime()) {
      updates.endDate = shiftedEnd(oldDate, existing.endDate, updates.date);
    }
    if (req.body.capacity !== undefined) {
      const parsedCapacity = parseCapacity(req.body.capacity);
      if (parsedCapacity === null) {
        return res.status(400).json({ message: "Capacity must be a whole number of 1 or more" });
      }
      const conflict = await capacityConflict(existing._id, parsedCapacity);
      if (conflict) return res.status(400).json({ message: conflict });
      updates.capacity = parsedCapacity;
    }

    const event = await Event.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    await recordAudit(req.user, "event.updated", `Edited event "${event.title}"`);
    await notifyEventRescheduled(event, { oldDate, oldLocation });
    // Raising capacity opens seats for anyone queued.
    try {
      await promoteFromWaitlist(event);
    } catch (promoteErr) {
      console.error("Failed to promote from waitlist:", promoteErr.message);
    }
    res.status(200).json({ message: "Event updated", event });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to update event") });
  }
}

// DELETE /api/admin/events/:id
async function deleteEventAdmin(req, res) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });

    // Must run before the registrations are deleted below -- it looks them
    // up itself to find out who to notify.
    await notifyEventCancelled(event);

    await event.deleteOne();
    await Registration.deleteMany({ event: event._id });
    await WaitlistEntry.deleteMany({ event: event._id });
    await EventQuestion.deleteMany({ event: event._id });
    await EventVolunteer.deleteMany({ event: event._id });
    // Students' "Save for later" lists must not keep pointing at a deleted event.
    await User.updateMany({ savedEvents: String(event._id) }, { $pull: { savedEvents: String(event._id) } });
    await destroyEventPhotos(event.photos);
    await recordAudit(req.user, "event.deleted", `Deleted event "${event.title}"`);
    res.status(200).json({ message: "Event deleted" });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to delete event") });
  }
}

// GET /api/admin/events/:id/registrations
// Lists everyone registered for an event, so an admin can see who showed up
// and mark attendance.
async function getEventRegistrations(req, res) {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (!(await canManageEvent(req.user, event))) return res.status(403).json(FORBIDDEN);

    const [registrations, waitlist] = await Promise.all([
      Registration.find({ event: req.params.id })
        .populate("user", "name email studentId language")
        .sort({ createdAt: 1 }),
      // Oldest first -- the order students will be promoted in. Shows organisers
      // how much unmet demand a full event has.
      WaitlistEntry.find({ event: req.params.id })
        .populate("user", "name email studentId language")
        .sort({ createdAt: 1 }),
    ]);

    res.status(200).json({ registrations, waitlist });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch registrations") });
  }
}

// PUT /api/admin/registrations/:id  -- mark a single registration attended/not
async function updateRegistrationAttendance(req, res) {
  try {
    const { attended } = req.body;
    if (typeof attended !== "boolean") {
      return res.status(400).json({ message: "attended must be true or false" });
    }

    const registration = await Registration.findById(req.params.id);
    if (!registration) return res.status(404).json({ message: "Registration not found" });

    const event = await Event.findById(registration.event);
    if (!event || !(await canManageEvent(req.user, event))) return res.status(403).json(FORBIDDEN);
    if (registration.status === "pending") {
      return res.status(400).json({ message: "Approve this request before marking attendance" });
    }

    registration.attended = attended;
    await registration.save();
    await registration.populate("user", "name email studentId language");
    res.status(200).json({ message: "Attendance updated", registration });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to update attendance") });
  }
}

// PUT /api/admin/registrations/:id/decision  { decision: "approve" | "reject" }
// For events that require approval. Approving confirms the student (and sends
// the confirmation with its calendar invite); declining removes the request,
// frees the seat for the waitlist and tells the student. Only a request that is
// still pending can be decided, so a double click can't send two emails.
async function decideRegistration(req, res) {
  try {
    const { decision } = req.body;
    if (decision !== "approve" && decision !== "reject") {
      return res.status(400).json({ message: 'decision must be "approve" or "reject"' });
    }

    const registration = await Registration.findById(req.params.id).populate("user", "name email studentId language");
    if (!registration) return res.status(404).json({ message: "Request not found -- the student may have withdrawn it" });

    const event = await Event.findById(registration.event);
    if (!event || !(await canManageEvent(req.user, event))) return res.status(403).json(FORBIDDEN);

    if (registration.status !== "pending") {
      return res.status(400).json({ message: "This request has already been decided" });
    }

    if (decision === "approve") {
      registration.status = "confirmed";
      await registration.save();
      await pushNotifications([registration.user?._id], {
        type: "join_approved",
        title: `You're in: your request to join ${event.title} was approved`,
        link: `/events/${event._id}`,
      });
      if (registration.user?.email) await sendRegistrationConfirmation(registration.user, event, registration.answers);
      return res.status(200).json({ message: "Request approved", registration });
    }

    await registration.deleteOne();
    await pushNotifications([registration.user?._id], {
      type: "join_declined",
      title: `Your request to join ${event.title} was declined`,
      link: `/events/${event._id}`,
    });
    if (registration.user?.email) await sendRequestDeclined(registration.user, event);
    // The declined request's seat can go to whoever is next in line.
    try {
      await promoteFromWaitlist(event);
    } catch (promoteErr) {
      console.error("Failed to promote from waitlist:", promoteErr.message);
    }
    res.status(200).json({ message: "Request declined", registration: { _id: registration._id, status: "declined" } });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to decide on the request") });
  }
}

// POST /api/admin/check-in  { code }
// Marks the registration behind a scanned QR code as attended. Safe to scan
// twice: the second time reports alreadyCheckedIn instead of failing.
async function checkInByCode(req, res) {
  try {
    const registrationId = verifyCheckInCode(req.body.code);
    if (!registrationId) {
      return res.status(400).json({ message: "That check-in code isn't valid" });
    }

    const registration = await Registration.findById(registrationId)
      .populate("user", "name studentId")
      .populate("event", "title date club coHosts");
    if (!registration || !registration.event) {
      return res.status(404).json({ message: "Registration not found -- it may have been cancelled" });
    }
    if (!(await canManageEvent(req.user, registration.event))) {
      return res.status(403).json({ message: "This student is registered for an event you don't manage" });
    }

    if (registration.status === "pending") {
      return res.status(400).json({ message: "This student's request hasn't been approved yet" });
    }

    const alreadyCheckedIn = registration.attended;
    if (!alreadyCheckedIn) {
      registration.attended = true;
      await registration.save();
    }

    res.status(200).json({
      alreadyCheckedIn,
      student: { name: registration.user?.name || "Unknown student", studentId: registration.user?.studentId || "" },
      event: { title: registration.event.title, date: registration.event.date },
    });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Check-in failed") });
  }
}

// POST /api/admin/events/:id/announce  { message }
// Emails everyone registered for the event. Recorded in the activity log
// because it's the one admin action that sends mail to many students at once.
async function announceToRegistrants(req, res) {
  try {
    const { message } = req.body;
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }
    const text = message.trim();
    if (text.length > 1000) {
      return res.status(400).json({ message: "Message must be 1000 characters or fewer" });
    }

    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: "Event not found" });
    if (!(await canManageEvent(req.user, event))) return res.status(403).json(FORBIDDEN);

    const sent = await notifyEventAnnouncement(event, text);
    await recordAudit(req.user, "event.announcement", `Sent a message to ${sent} registrant(s) of "${event.title}"`);

    res.status(200).json({ message: `Message sent to ${sent} student(s)`, sent });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to send message") });
  }
}

// POST /api/admin/clubs/:id/announce  { message }
// Emails everyone who joined the club (except those who opted out of club
// updates). Logged in the activity log like the event announcement.
async function announceToClubMembers(req, res) {
  try {
    const { message } = req.body;
    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }
    const text = message.trim();
    if (text.length > 1000) {
      return res.status(400).json({ message: "Message must be 1000 characters or fewer" });
    }

    const club = await Club.findById(req.params.id);
    if (!club) return res.status(404).json({ message: "Club not found" });
    if (!(await canManageClub(req.user, club._id))) return res.status(403).json(FORBIDDEN);

    const sent = await notifyClubAnnouncement(club, text);
    await recordAudit(req.user, "club.announcement", `Sent a message to ${sent} member(s) of "${club.name}"`);

    res.status(200).json({ message: `Message sent to ${sent} member(s)`, sent });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to send message") });
  }
}

module.exports = {
  getAllEventsAdmin,
  getEventByIdAdmin,
  updateEventAdmin,
  deleteEventAdmin,
  getEventRegistrations,
  updateRegistrationAttendance,
  decideRegistration,
  checkInByCode,
  announceToRegistrants,
  announceToClubMembers,
};
