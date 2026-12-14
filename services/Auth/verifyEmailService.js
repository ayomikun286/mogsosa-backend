
import crypto from "crypto";
import User from "../../models/User.js";

const verifyEmail = async (token) => {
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
    status: "pending_email_verification",
  }).select("+emailVerification.tokenHash");

  if (!user) {
    throw new Error("Invalid or expired verification link.");
  }

  // Verify email and update account status
  user.emailVerified = true;
  user.status = "pending_approval";

  user.emailVerification.verifiedAt = new Date();
  user.emailVerification.tokenHash = null;
  user.emailVerification.expiresAt = null;

  await user.save();

  return {
    message: "Email verified successfully. Your registration is awaiting approval.",
    userId: user._id,
  accountStatus: user.status,
  };
};

export default verifyEmail;
