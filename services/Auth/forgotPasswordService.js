
import crypto from "crypto";
import User from "../../models/User.js";
import sendEmail from "../../services/Email/emailService.js";
import passwordResetTemplate from "../Email/templates/passwordResetTemplate.js";
import { createAuditLog } from "../auditLog.service.js";

const RESET_TOKEN_EXPIRY = 30 * 60 * 1000; // 30 minutes
const RESET_REQUEST_COOLDOWN = 60 * 1000; // 1 minute

const GENERIC_RESPONSE =
  "If an account exists with this email, a password reset link will be sent shortly.";

export const forgotPasswordService = async (email, req) => {
  const normalizedEmail = email?.trim().toLowerCase();

  if (!normalizedEmail) {
    throw new Error("Email address is required.");
  }

  const user = await User.findOne({
    email: normalizedEmail,
    emailVerified: true,
  });

  // Don't reveal whether an account exists.
  if (!user) {
    return {
      success: true,
      message: GENERIC_RESPONSE,
    };
  }

  // Prevent repeated reset requests.
  const lastRequest = user.passwordReset?.requestedAt;

  if (
    lastRequest &&
    Date.now() - new Date(lastRequest).getTime() < RESET_REQUEST_COOLDOWN
  ) {
    return {
      success: true,
      message: GENERIC_RESPONSE,
    };
  }

  // Generate a secure reset token.
  const resetToken = crypto.randomBytes(32).toString("hex");

  // Store only the hashed token.
  const tokenHash = crypto
    .createHash("sha256")
    .update(resetToken)
    .digest("hex");

  const expiresAt = new Date(Date.now() + RESET_TOKEN_EXPIRY);

  user.passwordReset = {
    tokenHash,
    expiresAt,
    requestedAt: new Date(),
  };

  await user.save();

  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("FRONTEND_URL is not configured.");
  }

  const resetUrl = new URL("/reset-password", frontendUrl);
  resetUrl.searchParams.set("token", resetToken);

  const html = passwordResetTemplate({
    firstName: user.firstName,
    resetUrl: resetUrl.toString(),
  });

  try {
    await sendEmail({
      to: user.email,
      subject: "Reset Your MOGSOSA Connect Password",
      html,
    });
  } catch (error) {
    // Invalidate the token if sending throws an error.
    user.passwordReset = {
      tokenHash: null,
      expiresAt: null,
      requestedAt: null,
    };

    await user.save();

    throw error;
  }

  // Record successful password reset request.
  await createAuditLog({
    actor: user._id,
    action: "account.password_reset_requested",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      method: "email",
      expiresInMinutes: 30,
    },
    req,
  });

  return {
    success: true,
    message: GENERIC_RESPONSE,
  };
};
