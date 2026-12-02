const jwt = require("jsonwebtoken");
const sendEmail = require("../utils/sendEmail");
const renderEmail = require("../utils/emailTemplate");
const { escapeHtml } = require("../utils/escapeHtml");
const { accountEmail, pickLanguage } = require("../utils/emailText");

function signToken(userId) {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function sendTokenCookie(res, token) {
  res.cookie("token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    studentId: user.studentId || "",
    program: user.program || "",
    semester: user.semester || "",
    phone: user.phone || "",
    favoriteClub: user.favoriteClub || null,
    emailVerified: user.emailVerified,
    approvalStatus: user.approvalStatus,
    avatar: user.avatar || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(user.name)}&backgroundColor=4F46E5`,
    eventReminders: user.eventReminders !== false,
    clubUpdates: user.clubUpdates !== false,
    interests: user.interests || [],
    savedEvents: user.savedEvents || [],
    language: pickLanguage(user.language),
  };
}

async function sendVerificationEmail(user, languageOverride) {
  const verifyToken = jwt.sign(
    { id: user._id, purpose: "email-verify" },
    process.env.JWT_SECRET,
    { expiresIn: "24h" }
  );
  const verifyUrl = `${process.env.CLIENT_ORIGIN}/verify-email?token=${verifyToken}`;

  const mail = accountEmail("verify", pickLanguage(languageOverride, user.language), { name: user.name, escape: escapeHtml });
  await sendEmail({
    to: user.email,
    subject: mail.subject,
    html: renderEmail({ heading: mail.heading, bodyHtml: mail.bodyHtml, ctaText: mail.ctaText, ctaUrl: verifyUrl, language: mail.lang }),
  });
}

// Standard security practice (Google, GitHub, etc. all do this): whoever's
// password just changed should hear about it immediately, however it
// happened. This matters most of all for a reset, since that's exactly the
// path an attacker who already has your password would use to lock you
// out -- if that happens, this is what tells the real owner something's
// wrong, even though they're not logged in to see anything in the app
// itself. Best-effort, like every other email here.
async function sendPasswordChangedNotice(user) {
  const mail = accountEmail("passwordChanged", user.language, { name: user.name, escape: escapeHtml });
  await sendEmail({
    to: user.email,
    subject: mail.subject,
    html: renderEmail({ heading: mail.heading, bodyHtml: mail.bodyHtml, language: mail.lang }),
  });
}

module.exports = {
  signToken,
  sendTokenCookie,
  publicUser,
  sendVerificationEmail,
  sendPasswordChangedNotice,
};
