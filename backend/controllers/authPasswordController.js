const bcrypt = require("../utils/password");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { passwordProblem } = require("../utils/passwordRules");
const sendEmail = require("../utils/sendEmail");
const renderEmail = require("../utils/emailTemplate");
const { safeError } = require("../utils/errorMessage");
const { escapeHtml } = require("../utils/escapeHtml");
const { accountEmail, pickLanguage } = require("../utils/emailText");
const { sendPasswordChangedNotice, sendTokenCookie, signToken } = require("./authHelpers");

// PUT /api/auth/change-password  (requires login, current password required)
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || typeof currentPassword !== "string" || typeof newPassword !== "string") {
      return res.status(400).json({ message: "Current password and new password are required" });
    }
    const pwProblem = passwordProblem(newPassword);
    if (pwProblem) return res.status(400).json({ message: `New password ${pwProblem}` });

    // req.user comes from the protect middleware, which doesn't select the
    // password field (it's select: false on the schema), so it has to be
    // fetched again here.
    const user = await User.findById(req.user._id).select("+password");

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }

    user.password = await bcrypt.hash(newPassword);
    user.passwordChangedAt = new Date();
    await user.save();

    // passwordChangedAt invalidates every token issued before this instant,
    // including the one in this very request's cookie -- re-issue a fresh
    // one so the device that just changed the password stays logged in;
    // any other device/browser holding the old token gets logged out.
    const token = signToken(user._id);
    sendTokenCookie(res, token);

    try {
      await sendPasswordChangedNotice(user);
    } catch (emailErr) {
      console.error("Failed to send password-changed notice:", emailErr.message);
    }

    res.status(200).json({ message: "Password changed successfully" });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to change password") });
  }
}

// POST /api/auth/forgot-password
// Always responds with the same generic message whether or not the email
// is registered -- this prevents someone from using this endpoint to
// discover which emails have accounts (a common security consideration).
async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    // Must be text: a number or object would otherwise crash on .toLowerCase().
    if (!email || typeof email !== "string") return res.status(400).json({ message: "Email is required" });

    const genericResponse = {
      message: "If an account exists for that email, a reset link has been sent.",
    };

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.status(200).json(genericResponse);

    const resetToken = jwt.sign(
      { id: user._id, purpose: "password-reset" },
      process.env.JWT_SECRET,
      { expiresIn: "15m" }
    );

    const resetUrl = `${process.env.CLIENT_ORIGIN}/reset-password?token=${resetToken}`;

    try {
      const mail = accountEmail("reset", pickLanguage(req.body.language, user.language), { name: user.name, escape: escapeHtml });
      await sendEmail({
        to: user.email,
        subject: mail.subject,
        html: renderEmail({ heading: mail.heading, bodyHtml: mail.bodyHtml, ctaText: mail.ctaText, ctaUrl: resetUrl, language: mail.lang }),
      });
    } catch (emailErr) {
      console.error("Failed to send password reset email:", emailErr.message);
    }

    res.status(200).json(genericResponse);
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to process request") });
  }
}

// POST /api/auth/reset-password
async function resetPassword(req, res) {
  try {
    const { token, newPassword } = req.body;
    if (!token || !newPassword || typeof newPassword !== "string") {
      return res.status(400).json({ message: "Token and new password are required" });
    }
    const pwProblem = passwordProblem(newPassword);
    if (pwProblem) return res.status(400).json({ message: `Password ${pwProblem}` });

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(400).json({ message: "This reset link is invalid or has expired" });
    }

    if (decoded.purpose !== "password-reset") {
      return res.status(400).json({ message: "This reset link is invalid or has expired" });
    }

    const user = await User.findById(decoded.id);
    if (!user) return res.status(404).json({ message: "Account not found" });

    // This JWT stays valid for its full 15-minute expiry no matter how many
    // times it's used -- without this check, someone who intercepted the
    // reset link could replay it to reset the password again after the
    // legitimate user already used it once. Once a reset has happened,
    // reject any reset token issued before that moment (covers both a
    // replay of this exact token and an older unused one from an earlier
    // "forgot password" request).
    if (user.passwordChangedAt) {
      const changedAtSeconds = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (decoded.iat < changedAtSeconds) {
        return res.status(400).json({ message: "This reset link is invalid or has expired" });
      }
    }

    user.password = await bcrypt.hash(newPassword);
    user.passwordChangedAt = new Date();
    await user.save();

    try {
      await sendPasswordChangedNotice(user);
    } catch (emailErr) {
      console.error("Failed to send password-changed notice:", emailErr.message);
    }

    res.status(200).json({ message: "Password reset successfully. You can now log in." });
  } catch (err) {
    res.status(500).json({ message: safeError(err, "Failed to reset password") });
  }
}

module.exports = {
  changePassword,
  forgotPassword,
  resetPassword,
};
