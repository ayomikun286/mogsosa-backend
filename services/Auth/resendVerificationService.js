
import crypto from "crypto";
import validator from "validator";

import User from "../../models/User.js";
import sendEmail from "../Email/emailService.js";
import verificationTemplate from "../Email/templates/verificationTemplate.js";
import { createAuditLog } from "../auditLog.service.js";

const resendVerification = async (email, req) => {
  if (!email || typeof email !== "string") {
    throw new Error("Please provide your email address.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!validator.isEmail(normalizedEmail)) {
    throw new Error("Please provide a valid email address.");
  }

  const response = {
    message:
      "If your account requires verification, a new verification email will be sent.",
  };

  const user = await User.findOne({
    email: normalizedEmail,
    emailVerified: false,
    status: {
      $in: ["pending_email_verification", "active"],
    },
  }).select("+emailVerification.tokenHash");
  if (!user) {
    return response;
  }

  // Prevent repeated verification emails within 60 seconds.
  const lastSentAt = user.emailVerification?.sentAt;

  if (lastSentAt && Date.now() - new Date(lastSentAt).getTime() < 60000) {
    return response;
  }

  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("Frontend URL is not configured.");
  }

  const previousVerification = {
    tokenHash: user.emailVerification.tokenHash,
    expiresAt: user.emailVerification.expiresAt,
    sentAt: user.emailVerification.sentAt,
  };

  const verificationToken = crypto.randomBytes(32).toString("hex");

  const verificationTokenHash = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

  user.emailVerification.tokenHash = verificationTokenHash;
  user.emailVerification.expiresAt = new Date(
    Date.now() + 24 * 60 * 60 * 1000
  );
  user.emailVerification.sentAt = new Date();

  await user.save();

  const verificationUrl =
    `${frontendUrl.replace(/\/$/, "")}/verify-email-link?token=${verificationToken}`;

  const html = verificationTemplate({
    firstName: user.firstName,
    verificationUrl,
    crestUrl: process.env.MOGSOSA_CREST_URL || "",
    schoolImageUrl: process.env.MOGSOSA_SCHOOL_IMAGE_URL || "",
  });

  try {
    await sendEmail({
      to: user.email,
      subject: "Verify Your Email Address - MOGSOSA Connect",
      html,
    });
  } catch (error) {
    user.emailVerification.tokenHash = previousVerification.tokenHash;
    user.emailVerification.expiresAt = previousVerification.expiresAt;
    user.emailVerification.sentAt = previousVerification.sentAt;

    await user.save();

    throw new Error(
      "Unable to resend verification email. Please try again."
    );
  }

  // Record successful verification email resend.
  await createAuditLog({
    actor: user._id,
    action: "account.verification_email_resent",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      email: user.email,
    },
    req,
  });

  return response;
};

export default resendVerification;
