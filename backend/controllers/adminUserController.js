const { removeUserAndData } = require("../utils/deleteAccountData");
const User = require("../models/User");
const Event = require("../models/Event");
const { recordAudit } = require("../utils/audit");
const { safeError } = require("../utils/errorMessage");
const sendEmail = require("../utils/sendEmail");
const renderEmail = require("../utils/emailTemplate");
const { pickLanguage } = require("../utils/emailText");
const { noticeEmail } = require("../utils/noticeEmailText");
const { escapeHtml } = require("../utils/escapeHtml");
const { pickAdminUserFields, adminUserFieldsProblem } = require("../utils/adminUserFields");

// Best-effort, same pattern as every other email in this app -- a failed
// send is logged and swallowed, never allowed to turn a successful approval
// decision into a 500.
async function notifyApprovalDecision(user, approvalStatus) {
  try {
    const isApproved = approvalStatus === "approved";
    const lang = pickLanguage(user.language);
    const mail = noticeEmail(isApproved ? "approved" : "rejected", lang, { name: escapeHtml(user.name) });
    await sendEmail({
      to: user.email,
      subject: mail.subject,
      html: renderEmail({
        heading: mail.heading,
        bodyHtml: mail.bodyHtml,
        ctaText: isApproved ? mail.ctaText : undefined,
        ctaUrl: isApproved ? `${process.env.CLIENT_ORIGIN}/login` : undefined,
        language: lang,
      }),
    });
  } catch (emailErr) {
    console.error("Failed to send approval decision email:", emailErr.message);
  }
}

// GET /api/admin/users
async function getAllUsers(req, res) {
  try {
    const users = await User.find();
    res.status(200).json({ users });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch users") });
  }
}

// GET /api/admin/users/:id
async function getUserById(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.status(200).json({ user });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch user") });
  }
}

// GET /api/admin/users/:id/events
async function getUserEvents(req, res) {
  try {
    const events = await Event.find({ createdBy: req.params.id });
    res.status(200).json({ events });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to fetch user's events") });
  }
}

// PUT /api/admin/users/:id  (only role, approval status and plain profile fields are accepted -- see utils/adminUserFields.js)
//
// Two safety nets here that the frontend already enforces via disabled
// buttons, but the UI alone isn't a security boundary -- a direct API call
// bypasses it entirely, so both checks are repeated here:
//   1. An admin can't change their OWN role or approval status through this
//      route -- stops an admin from accidentally (or via a crafted request)
//      demoting or un-approving themselves out of the admin panel.
//   2. The last remaining admin account can't be demoted to "user" -- without
//      this, demoting it would leave the entire app with zero admins and no
//      way to promote anyone back short of editing the database directly.
async function updateUser(req, res) {
  try {
    const safeUpdates = pickAdminUserFields(req.body);
    const fieldsProblem = adminUserFieldsProblem(safeUpdates);
    if (fieldsProblem) return res.status(400).json({ message: fieldsProblem });
    const targetId = req.params.id;

    if (targetId === req.user._id.toString() && ("role" in safeUpdates || "approvalStatus" in safeUpdates)) {
      return res.status(400).json({ message: "You can't change your own role or approval status" });
    }

    if ("role" in safeUpdates && safeUpdates.role !== "admin") {
      const target = await User.findById(targetId);
      if (target?.role === "admin") {
        const adminCount = await User.countDocuments({ role: "admin" });
        if (adminCount <= 1) {
          return res.status(400).json({ message: "Can't demote the last remaining admin" });
        }
      }
    }

    // Captured before the update so the email below only fires on an actual
    // transition (e.g. pending -> approved), not every time a request
    // happens to include approvalStatus set to what it already was.
    let oldApprovalStatus = null;
    if ("approvalStatus" in safeUpdates) {
      const target = await User.findById(targetId);
      oldApprovalStatus = target?.approvalStatus ?? null;
    }

    const user = await User.findByIdAndUpdate(targetId, safeUpdates, {
      new: true,
      runValidators: true,
    });
    if (!user) return res.status(404).json({ message: "User not found" });

    const newApprovalStatus = safeUpdates.approvalStatus;
    if (
      oldApprovalStatus !== null &&
      newApprovalStatus !== oldApprovalStatus &&
      (newApprovalStatus === "approved" || newApprovalStatus === "rejected")
    ) {
      await notifyApprovalDecision(user, newApprovalStatus);
    }
    if ("role" in safeUpdates) {
      await recordAudit(req.user, "user.role_changed", `Set ${user.name} (${user.email}) to ${user.role}`);
    }
    if (oldApprovalStatus !== null && newApprovalStatus !== oldApprovalStatus && ["approved", "rejected"].includes(newApprovalStatus)) {
      await recordAudit(req.user, `user.${newApprovalStatus}`, `${newApprovalStatus === "approved" ? "Approved" : "Rejected"} ${user.name} (${user.email})`);
    }
    res.status(200).json({ message: "User updated", user });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to update user") });
  }
}

// PUT /api/admin/users/:id/verify-email
// Marks a student's email address as verified by hand, for when the verification
// email never reached them (mail trouble, a mistyped inbox). Deliberately its
// own admin-only action, not part of the general user update, and recorded in
// the activity log -- it skips the proof that the student owns the address.
// It does not approve the account; that is still a separate decision.
async function markEmailVerified(req, res) {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });
    if (user.emailVerified) {
      return res.status(200).json({ message: "This email is already verified", user: publicUserSummary(user) });
    }
    user.emailVerified = true;
    await user.save();
    await recordAudit(req.user, "user.email_verified", `Marked ${user.name} (${user.email}) as email-verified by hand`);
    res.status(200).json({ message: `${user.name}'s email is now marked as verified`, user: publicUserSummary(user) });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to verify email") });
  }
}

function publicUserSummary(user) {
  return { _id: user._id, name: user.name, email: user.email, emailVerified: user.emailVerified, approvalStatus: user.approvalStatus };
}

// PUT /api/admin/users/bulk-approve  { userIds: [...] }
// Approves many pending accounts at once (start-of-semester sign-up rush).
// Only accounts that are still "pending" are touched, so ids that were already
// approved/rejected (or don't exist) are skipped rather than overwritten.
async function bulkApproveUsers(req, res) {
  try {
    const { userIds } = req.body;
    if (
      !Array.isArray(userIds) ||
      userIds.length === 0 ||
      userIds.length > 200 ||
      userIds.some((id) => typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id))
    ) {
      return res.status(400).json({ message: "userIds must be a list of 1 to 200 user ids" });
    }
    const ids = [...new Set(userIds)];

    const pending = await User.find({ _id: { $in: ids }, approvalStatus: "pending" }).select("name email language");
    if (pending.length === 0) {
      return res.status(200).json({ message: "No pending accounts to approve", approved: 0 });
    }

    await User.updateMany({ _id: { $in: pending.map((u) => u._id) }, approvalStatus: "pending" }, { approvalStatus: "approved" });
    await Promise.allSettled(pending.map((u) => notifyApprovalDecision(u, "approved")));
    await recordAudit(req.user, "user.approved_bulk", `Approved ${pending.length} account${pending.length === 1 ? "" : "s"} at once`);

    res.status(200).json({ message: `Approved ${pending.length} account${pending.length === 1 ? "" : "s"}`, approved: pending.length });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to approve accounts") });
  }
}

// DELETE /api/admin/users/:id  -- cascade-deletes their events/registrations
async function deleteUser(req, res) {
  try {
    if (req.params.id === req.user._id.toString()) {
      return res.status(400).json({ message: "You can't delete your own account" });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.role === "admin") {
      const adminCount = await User.countDocuments({ role: "admin" });
      if (adminCount <= 1) {
        return res.status(400).json({ message: "Can't delete the last remaining admin" });
      }
    }

    await removeUserAndData(user);
    await recordAudit(req.user, "user.deleted", `Deleted account ${user.name} (${user.email})`);

    res.status(200).json({ message: "User deleted" });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to delete user") });
  }
}

module.exports = {
  getAllUsers,
  getUserById,
  getUserEvents,
  updateUser,
  markEmailVerified,
  bulkApproveUsers,
  deleteUser,
};
