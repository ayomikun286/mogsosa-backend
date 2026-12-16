
import bcrypt from "bcrypt";
import validator from "validator";
import mongoose from "mongoose";
import crypto from "crypto";
import jwt from "jsonwebtoken";

import User from "../../models/User.js";
import YearSet from "../../models/YearSet/yearSet.js";

import sendEmail from "../Email/emailService.js";
import verificationTemplate from "../Email/templates/verificationTemplate.js";
import { createAuditLog } from "../auditLog.service.js";

// Validate registration data
const validateRegistrationData = (data) => {
  const {
    firstName,
    lastName,
    otherNames,
    yearSetId,
    startYear,
    recognitionNote,
    email,
    phone,
    country,
    stateOrRegion,
    preferredContact,
    password,
    confirmPassword,
    privacyAccepted,
  } = data;

  if (
    !firstName?.trim() ||
    !lastName?.trim() ||
    !yearSetId ||
    !email?.trim() ||
    !phone?.trim() ||
    !country?.trim() ||
    !password ||
    !confirmPassword
  ) {
    throw new Error("Please complete all required fields.");
  }

  if (!validator.isEmail(email.trim())) {
    throw new Error("Please provide a valid email address.");
  }

  if (!mongoose.Types.ObjectId.isValid(yearSetId)) {
    throw new Error("Invalid Year Set selection.");
  }

  let normalizedStartYear = null;

  if (startYear !== undefined && startYear !== null && startYear !== "") {
    normalizedStartYear = Number(startYear);

    if (!Number.isInteger(normalizedStartYear)) {
      throw new Error("Please provide a valid starting year.");
    }
  }

  if (password.length < 10) {
    throw new Error("Password must contain at least 10 characters.");
  }

  if (!/[A-Za-z]/.test(password)) {
    throw new Error("Password must contain at least one letter.");
  }

  if (!/[0-9]/.test(password)) {
    throw new Error("Password must contain at least one number.");
  }

  if (password !== confirmPassword) {
    throw new Error("Passwords do not match.");
  }

  if (privacyAccepted !== true) {
    throw new Error("You must accept the Privacy Policy to register.");
  }

  return {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    otherNames: otherNames?.trim() || "",
    yearSetId,
    startYear: normalizedStartYear,
    recognitionNote: recognitionNote?.trim() || "",
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    country: country.trim(),
    stateOrRegion: stateOrRegion?.trim() || "",
    preferredContact: preferredContact?.trim() || "",
    password,
  };
};

// Register user
const registerUser = async (data) => {
  const { req, ...registrationData } = data;

  const userData = validateRegistrationData(registrationData);

  // Check Year Set availability
  const yearSet = await YearSet.findOne({
    _id: userData.yearSetId,
    isRegistrationOpen: true,
  });

  if (!yearSet) {
    throw new Error("Registration is not available for this Year Set.");
  }

  // Check existing email
  const existingUser = await User.findOne({
    email: userData.email,
  });

  if (existingUser) {
    throw new Error("An account with this email already exists.");
  }

  // Check frontend URL configuration
  const frontendUrl = process.env.FRONTEND_URL;

  if (!frontendUrl) {
    throw new Error("Frontend URL is not configured.");
  }

  // Generate verification token
  const verificationToken = crypto.randomBytes(32).toString("hex");

  // Hash token before storing it
  const verificationTokenHash = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");

  // Hash password
  const hashedPassword = await bcrypt.hash(userData.password, 12);

  // Create account
  const user = await User.create({
    ...userData,
    password: hashedPassword,
    status: "pending_email_verification",
    emailVerified: false,
    privacyConsent: {
      accepted: true,
      acceptedAt: new Date(),
    },
    emailVerification: {
      tokenHash: verificationTokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      sentAt: new Date(),
    },
  });

  // Build verification link
  const verificationUrl =
    `${frontendUrl.replace(/\/$/, "")}/verify-email-link?token=${verificationToken}`;

  // Generate email HTML
  const html = verificationTemplate({
    firstName: user.firstName,
    verificationUrl,
    crestUrl: process.env.MOGSOSA_CREST_URL || "",
    schoolImageUrl: process.env.MOGSOSA_SCHOOL_IMAGE_URL || "",
  });

  // Send verification email
  try {
    await sendEmail({
      to: user.email,
      subject: "Verify Your Email Address - MOGSOSA Connect",
      html,
    });
  } catch (error) {
    console.error("MOGSOSA verification email failed:", error);

    await User.findByIdAndDelete(user._id);

    throw new Error(
      "Registration could not be completed because the verification email could not be sent. Please try again."
    );
  }

  // Record successful registration
  await createAuditLog({
    actor: user._id,
    action: "account.registered",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      email: user.email,
      yearSetId: user.yearSetId,
      yearSetName: yearSet.name,
      status: user.status,
    },
    req,
  });

  // Generate applicant session
  const sessionToken = jwt.sign(
    {
      userId: user._id.toString(),
      type: "applicant",
    },
    process.env.JWT_SECRET,
    { expiresIn: "30m" }
  );

  return {
    message:
      "Registration successful. Please check your email to verify your account.",
    userId: user._id,
    sessionToken,
    accessType: "applicant",
    accountStatus: user.status,
  };
};

export default registerUser;
