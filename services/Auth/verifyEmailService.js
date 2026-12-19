
import crypto from "crypto";
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

const verifyEmail = async (token, req) => {
  if (!token || typeof token !== "string") {
    throw new Error("Verification token is required.");
  }

  // Hash the received token
  const tokenHash = crypto
    .createHash("sha256")
    .update(token)
    .digest("hex");

  // Find account using the token hash
  const user = await User.findOne({
    "emailVerification.tokenHash": tokenHash,
    "emailVerification.expiresAt": { $gt: new Date() },
    emailVerified: false,
    status: {
      $in: ["pending_email_verification", "active"],
    },
  }).select("+emailVerification.tokenHash");

  if (!user) {
    throw new Error("Invalid or expired verification link.");
  }

  // Verify email and update account status
  const previousStatus = user.status;

  user.emailVerified = true;

  if (previousStatus === "pending_email_verification") {
    user.status = "pending_approval";
  }

  user.emailVerification.verifiedAt = new Date();
  user.emailVerification.tokenHash = null;
  user.emailVerification.expiresAt = null;
  await user.save();

  // Record successful email verification
  await createAuditLog({
    actor: user._id,
    action: "account.email_verified",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      email: user.email,
      previousStatus,
      newStatus: user.status,
    },
    req,
  });

  return {
    message:
      "Email verified successfully. Your registration is awaiting approval.",
    userId: user._id,
    accountStatus: user.status,
  };
};

export default verifyEmail;
