const bcrypt = require("../utils/password");
const { isObjectId } = require("../middleware/validateId");
const User = require("../models/User");
const { cleanProfileFields } = require("../utils/profileFields");
const sendEmail = require("../utils/sendEmail");
const renderEmail = require("../utils/emailTemplate");
const { safeError } = require("../utils/errorMessage");
const { escapeHtml } = require("../utils/escapeHtml");
const { accountEmail } = require("../utils/emailText");
const { removeUserAndData } = require("../utils/deleteAccountData");
const { buildPersonalData } = require("../utils/personalData");
const Registration = require("../models/Registration");
const WaitlistEntry = require("../models/WaitlistEntry");
const ClubMembership = require("../models/ClubMembership");
const Club = require("../models/Club");
const Notification = require("../models/Notification");
const ClubJoinRequest = require("../models/ClubJoinRequest");
const EventQuestion = require("../models/EventQuestion");
const EventVolunteer = require("../models/EventVolunteer");
const ClubIdea = require("../models/ClubIdea");
const ClubAlumnus = require("../models/ClubAlumnus");
const ClubPoll = require("../models/ClubPoll");
const BoardPost = require("../models/BoardPost");
const ClubPost = require("../models/ClubPost");
const PushSubscription = require("../models/PushSubscription");
const Event = require("../models/Event");
const ContactMessage = require("../models/ContactMessage");
const { recordAudit } = require("../utils/audit");
const { publicUser } = require("./authHelpers");

// PUT /api/auth/profile  -- update your own profile (requires login)
async function updateProfile(req, res) {
  try {
    // Only the whitelisted profile fields are read from the body (so role,
    // approval status, email etc. can't be set here), each type- and
    // length-checked.
    const { values: updates, error: profileError } = cleanProfileFields(req.body);
    if (profileError) return res.status(400).json({ message: profileError });

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({ message: "Profile updated", user: publicUser(user) });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to update profile") });
  }
}

// PUT /api/auth/favorite-club  -- set or clear your one favorite club
// (requires login). Deliberately independent of ClubMembership: favoriting
// a club is just a bookmark and never implies joining it.
async function toggleFavoriteClub(req, res) {
  try {
    const { clubId } = req.body;
    if (!clubId) return res.status(400).json({ message: "clubId is required" });

    if (!isObjectId(clubId)) return res.status(404).json({ message: "Club not found" });

    const Club = require("../models/Club");
    const club = await Club.findById(clubId);
    if (!club) return res.status(404).json({ message: "Club not found" });

    const isSameFavorite = req.user.favoriteClub?.toString() === clubId;
    req.user.favoriteClub = isSameFavorite ? null : clubId;
    await req.user.save();

    res.status(200).json({ message: "Favorite updated", user: publicUser(req.user) });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to update favorite") });
  }
}

// GET /api/auth/export  (requires login)
// Everything the app stores about the logged-in person, as a JSON download.
async function exportMyData(req, res) {
  try {
    const [user, registrations, waitlist, memberships, ledClubs, notifications, joinRequests, questions, clubIdeas, volunteering, boardPosts, eventsCreated, clubPosts, clubPollsVoted, phoneAlertDevices] = await Promise.all([
      User.findById(req.user._id).populate("favoriteClub", "name"),
      Registration.find({ user: req.user._id }).populate("event", "title date").sort({ createdAt: 1 }),
      WaitlistEntry.find({ user: req.user._id }).populate("event", "title date").sort({ createdAt: 1 }),
      ClubMembership.find({ user: req.user._id }).populate("club", "name").sort({ createdAt: 1 }),
      Club.find({ leaders: req.user._id }).select("name").sort({ name: 1 }),
      Notification.find({ user: req.user._id }).select("title read createdAt").sort({ createdAt: 1 }),
      ClubJoinRequest.find({ user: req.user._id }).populate("club", "name").sort({ createdAt: 1 }),
      EventQuestion.find({ author: req.user._id }).populate("event", "title").sort({ createdAt: 1 }),
      ClubIdea.find({ author: req.user._id }).populate("club", "name").sort({ createdAt: 1 }),
      EventVolunteer.find({ user: req.user._id }).populate("event", "title date volunteerRoles").sort({ createdAt: 1 }),
      BoardPost.find({ author: req.user._id }).select("category title body contact createdAt expiresAt").sort({ createdAt: 1 }),
      Event.find({ createdBy: req.user._id }).select("title date").sort({ date: 1 }),
      ClubPost.find({ author: req.user._id }).populate("club", "name").select("club body createdAt").sort({ createdAt: 1 }),
      ClubPoll.countDocuments({ "options.voters": req.user._id }),
      PushSubscription.countDocuments({ user: req.user._id }),
    ]);
    if (!user) return res.status(404).json({ message: "Account not found" });
    // Contact messages carry an email address, not an account, so they are
    // matched on this account's address.
    const alumniOf = await ClubAlumnus.find({ user: req.user._id }).populate("club", "name").sort({ createdAt: 1 });
    const contactMessages = await ContactMessage.find({ email: String(user.email || "").toLowerCase() })
      .select("subject message createdAt")
      .sort({ createdAt: 1 });
    res.status(200).json(buildPersonalData({ user, registrations, waitlist, memberships, ledClubs, notifications, joinRequests, questions, contactMessages, clubIdeas, volunteering, boardPosts, eventsCreated, clubPosts, clubPollsVoted, phoneAlertDevices, alumniOf }));
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to export your data") });
  }
}

// DELETE /api/auth/account  { password }  (requires login)
// Lets a student delete their own account and everything attached to it.
// Needs the password again so a stolen session can't wipe someone's account.
// Admins can't use this -- an admin has to be demoted (or removed) by another
// admin, which also guarantees there is always an admin left.
async function deleteAccount(req, res) {
  try {
    const { password } = req.body;
    if (!password || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your password to delete your account" });
    }
    if (req.user.role === "admin") {
      return res.status(403).json({
        message: "Admin accounts can't be deleted here. Ask another admin to change your role or remove the account.",
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) return res.status(404).json({ message: "Account not found" });
    if (!(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: "Password is incorrect" });
    }

    const { name, email, language } = user;
    await removeUserAndData(user);
    await recordAudit({ name }, "user.selfDeleted", `${name} (${email}) deleted their own account`);

    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    });

    try {
      const mail = accountEmail("accountDeleted", language, { name, escape: escapeHtml });
      await sendEmail({
        to: email,
        subject: mail.subject,
        html: renderEmail({ heading: mail.heading, bodyHtml: mail.bodyHtml, language: mail.lang }),
      });
    } catch (emailErr) {
      console.error("Failed to send account-deleted notice:", emailErr.message);
    }

    res.status(200).json({ message: "Your account has been deleted" });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to delete account") });
  }
}

module.exports = {
  updateProfile,
  toggleFavoriteClub,
  exportMyData,
  deleteAccount,
};
