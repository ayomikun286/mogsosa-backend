
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import validator from "validator";
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME = 15 * 60 * 1000; // 15 minutes

const createToken = (user, type, expiresIn) => {
  return jwt.sign(
    {
      userId: user._id.toString(),
      type,
      roles: user.roles,
    },
    process.env.JWT_SECRET,
    { expiresIn }
  );
};

export const loginUser = async ({ email, password, req }) => {
  if (!email || !password) {
    throw new Error("Email and password are required.");
  }

  const normalizedEmail = email.trim().toLowerCase();

  if (!validator.isEmail(normalizedEmail)) {
    throw new Error("Invalid email or password.");
  }

  const user = await User.findOne({
    email: normalizedEmail,
  }).select("+password");

  if (!user) {
    // Do not reveal whether an account exists.
    throw new Error("Invalid email or password.");
  }

  // Check whether the account is locked.
  if (user.lockUntil && user.lockUntil > Date.now()) {
    const remainingMinutes = Math.ceil(
      (user.lockUntil.getTime() - Date.now()) / 60000
    );

    await createAuditLog({
      actor: user._id,
      action: "auth.login_blocked",
      resource: "User",
      resourceId: user._id,
      targetUser: user._id,
      details: {
        reason: "account_locked",
        remainingMinutes,
      },
      req,
    });

    throw new Error(
      `Too many failed login attempts. Try again in ${remainingMinutes} minute(s).`
    );
  }

  // Reset expired lockout.
  if (user.lockUntil && user.lockUntil <= Date.now()) {
    user.loginAttempts = 0;
    user.lockUntil = null;
  }

  if (user.status === "suspended") {
  throw new Error(
    "Your account has been suspended. Please contact the association for assistance."
  );
}

  const passwordMatches = await bcrypt.compare(
    password,
    user.password
  );

  if (!passwordMatches) {
    const now = new Date();

    const updatedUser = await User.findOneAndUpdate(
      {
        _id: user._id,
        $or: [
          { lockUntil: null },
          { lockUntil: { $exists: false } },
          { lockUntil: { $lte: now } },
        ],
      },
      [
        {
          $set: {
            loginAttempts: {
              $add: [{ $ifNull: ["$loginAttempts", 0] }, 1],
            },
          },
        },
        {
          $set: {
            lockUntil: {
              $cond: [
                { $gte: ["$loginAttempts", MAX_LOGIN_ATTEMPTS] },
                new Date(Date.now() + LOCK_TIME),
                null,
              ],
            },
          },
        },
      ],
      { new: true, updatePipeline: true }
    );

    if (!updatedUser) {
      throw new Error(
        "Too many failed login attempts. Please try again later."
      );
    }

    const locked = updatedUser.loginAttempts >= MAX_LOGIN_ATTEMPTS;

    await createAuditLog({
      actor: user._id,
      action: locked
        ? "auth.account_locked"
        : "auth.login_failed",
      resource: "User",
      resourceId: user._id,
      targetUser: user._id,
      details: {
        reason: "incorrect_password",
        attempts: updatedUser.loginAttempts,
        ...(locked && { lockDurationMinutes: 15 }),
      },
      req,
    });

    if (locked) {
      throw new Error(
        "Too many failed login attempts. Your account is locked for 15 minutes."
      );
    }

    throw new Error("Invalid email or password.");
  }

  // Reset failed attempts after successful authentication.
  if (user.loginAttempts > 0 || user.lockUntil) {
    user.loginAttempts = 0;
    user.lockUntil = null;
    await user.save();
  }

  // All application-stage accounts use one applicant session.
  const applicantStatuses = [
    "pending_email_verification",
    "pending_approval",
    "more_information_requested",
    "rejected",
  ];

  if (applicantStatuses.includes(user.status)) {
    const token = createToken(
      user,
      "applicant",
      process.env.APPLICANT_TOKEN_EXPIRES_IN || "30m"
    );

    await createAuditLog({
      actor: user._id,
      action: "auth.login_success",
      resource: "User",
      resourceId: user._id,
      targetUser: user._id,
      details: {
        accessType: "applicant",
        accountStatus: user.status,
      },
      req,
    });

    return {
      success: true,
      accountStatus: user.status,
      accessType: "applicant",
      token,
      message:
        user.status === "pending_email_verification"
          ? "Login successful. Please verify your email address."
          : user.status === "rejected"
            ? "Your application has been rejected."
            : "Login successful.",
      ...(user.status === "rejected" && {
        rejectionReason: user.approval?.rejectionReason || "",
      }),
    };
  }

  if (user.status === "active") {
    const token = createToken(
      user,
      "member",
      process.env.JWT_EXPIRES_IN || "7d"
    );

    await createAuditLog({
      actor: user._id,
      action: "auth.login_success",
      resource: "User",
      resourceId: user._id,
      targetUser: user._id,
      details: {
        accessType: "member",
        accountStatus: user.status,
        roles: user.roles,
      },
      req,
    });

    return {
      success: true,
      accountStatus: user.status,
      accessType: "member",
      token,
      message: "Login successful.",
    };
  }

  throw new Error(
    "Your account is not currently eligible to log in."
  );
};
