
import crypto from "crypto";
import bcrypt from "bcrypt";
import validator from "validator";
import { createAuditLog } from "../auditLog.service.js";
import User from "../../models/User.js";
import sendEmail from "../Email/emailService.js";
import verificationTemplate from "../Email/templates/verificationTemplate.js";

const changeEmail = async ({ currentEmail, newEmail, password,req }) => {
  if (!currentEmail || !newEmail || !password) {
    throw new Error("Please provide all required fields.");
  }

  const normalizedCurrentEmail = currentEmail.trim().toLowerCase();
  const normalizedNewEmail = newEmail.trim().toLowerCase();

  if (!validator.isEmail(normalizedCurrentEmail)) {
    throw new Error("Please provide a valid current email address.");
  }

  if (!validator.isEmail(normalizedNewEmail)) {
    throw new Error("Please provide a valid new email address.");
  }

  if (normalizedCurrentEmail === normalizedNewEmail) {
    throw new Error("Your new email must be different from your current email.");
  }

  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("Frontend URL is not configured.");
  }

  // Find unverified account and explicitly retrieve password hash.
  const user = await User.findOne({
    email: normalizedCurrentEmail,
    emailVerified: false,
    status: "pending_email_verification",
  }).select("+password +emailVerification.tokenHash");

  if (!user) {
    throw new Error("Unable to process this request.");
  }

  // Verify account password.
  const passwordMatches = await bcrypt.compare(password, user.password);

  if (!passwordMatches) {
    throw new Error("The password you entered is incorrect.");
  }

  // Check whether the new email is already in use.
  const existingUser = await User.findOne({
    email: normalizedNewEmail,
  });

  if (existingUser) {
    throw new Error("This email address is already in use.");
  }

  // Preserve existing verification details in case email delivery fails.
  const previousEmail = user.email;

  const previousVerification = {
    tokenHash: user.emailVerification.tokenHash,
    expiresAt: user.emailVerification.expiresAt,
    sentAt: user.emailVerification.sentAt,
    verifiedAt: user.emailVerification.verifiedAt,
  };

  // Generate a fresh verification token.
  const verificationToken = crypto.randomBytes(32).toString("hex");

  const verificationTokenHash = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

  // Update account email and verification details.
  user.email = normalizedNewEmail;

  user.emailVerification.tokenHash = verificationTokenHash;
  user.emailVerification.expiresAt = new Date(
    Date.now() + 24 * 60 * 60 * 1000
  );
  user.emailVerification.sentAt = new Date();
  user.emailVerification.verifiedAt = null;

  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new Error("This email address is already in use.");
    }

    throw error;
  }

  // Build new verification link.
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
      to: normalizedNewEmail,
      subject: "Verify Your New Email Address - MOGSOSA Connect",
      html,
    });
  } catch (error) {
    // Restore previous email and verification details.
    user.email = previousEmail;

    user.emailVerification.tokenHash = previousVerification.tokenHash;
    user.emailVerification.expiresAt = previousVerification.expiresAt;
    user.emailVerification.sentAt = previousVerification.sentAt;
    user.emailVerification.verifiedAt = previousVerification.verifiedAt;

    await user.save();

    throw new Error(
      "Unable to send verification email to your new address. Your previous email remains unchanged."
    );
  }


    await createAuditLog({
    actor: user._id,
    action: "account.email_changed",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      previousEmail,
      newEmail: normalizedNewEmail,
    },
    req,
  });


  return {
    message: "Email address updated successfully. Please check your new email for verification.",
  };
};

export default changeEmail;
