
import crypto from "crypto";
import bcrypt from "bcrypt";
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

export const resetPasswordService = async ({ token, password, req }) => {
  if (!token || !password) {
    throw new Error("Reset token and new password are required.");
  }

  // Hash the incoming token to match the stored token hash.
  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  // Find the account with a valid, unexpired reset token.
  const user = await User.findOne({
    "passwordReset.tokenHash": tokenHash,
    "passwordReset.expiresAt": { $gt: new Date() },
    emailVerified: true,
  });

  if (!user) {
    throw new Error("This password reset link is invalid or has expired.");
  }

  if (password.length < 10 || !/\d/.test(password)) {
    throw new Error(
      "Password must be at least 10 characters long and contain at least one number."
    );
  }

  // Hash the new password.
  const hashedPassword = await bcrypt.hash(password, 12);

  user.password = hashedPassword;

  // Invalidate the reset token after successful use.
  user.passwordReset = {
    tokenHash: null,
    expiresAt: null,
    requestedAt: null,
  };

  // Reset failed login attempts.
  user.loginAttempts = 0;
  user.lockUntil = null;

  await user.save();

  // Record successful password reset.
  await createAuditLog({
    actor: user._id,
    action: "account.password_reset",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      method: "email_reset_link",
    },
    req,
  });

  return {
    success: true,
    message: "Your password has been reset successfully. You can now log in.",
  };
};
