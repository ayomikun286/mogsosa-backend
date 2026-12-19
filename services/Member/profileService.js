
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

const ALLOWED_PROFILE_FIELDS = [
  "firstName",
  "lastName",
  "otherNames",
  "email",
  "phone",
  "country",
  "stateOrRegion",
  "profession",
  "bio",
];

export const updateMemberProfile = async (userId, updates, req) => {
  const profileUpdates = {};

  for (const field of ALLOWED_PROFILE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      if (typeof updates[field] !== "string") {
        throw new Error(`${field} must be a string.`);
      }

      profileUpdates[field] =
        field === "email"
          ? updates[field].trim().toLowerCase()
          : updates[field].trim();
    }
  }

  if (Object.keys(profileUpdates).length === 0) {
    throw new Error("No valid profile fields provided.");
  }

  if (
    ("firstName" in profileUpdates && !profileUpdates.firstName) ||
    ("lastName" in profileUpdates && !profileUpdates.lastName)
  ) {
    throw new Error("First name and last name cannot be empty.");
  }

  if ("phone" in profileUpdates && !profileUpdates.phone) {
    throw new Error("Phone number cannot be empty.");
  }

  if ("country" in profileUpdates && !profileUpdates.country) {
    throw new Error("Country cannot be empty.");
  }

  if ("email" in profileUpdates) {
    const email = profileUpdates.email;

    if (!email) {
      throw new Error("Email address cannot be empty.");
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      throw new Error("Please provide a valid email address.");
    }
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new Error("Member account not found.");
  }

  const changes = {};
  let emailChanged = false;

  // Check whether the new email belongs to another account.
  if (
    profileUpdates.email &&
    profileUpdates.email !== user.email.toLowerCase()
  ) {
    const existingUser = await User.findOne({
      email: profileUpdates.email,
      _id: { $ne: userId },
    });

    if (existingUser) {
      throw new Error("This email address is already in use.");
    }

    user.email = profileUpdates.email;
    user.emailVerified = false;

    // Clear the previous verification details.
    user.set("emailVerification.tokenHash", null);
    user.set("emailVerification.expiresAt", null);
    user.set("emailVerification.sentAt", null);
    user.set("emailVerification.verifiedAt", null);

    emailChanged = true;

    // Avoid storing the actual email address in the audit log.
    changes.email = {
      changed: true,
    };
  }

  // Apply other profile changes.
  for (const [field, newValue] of Object.entries(profileUpdates)) {
    if (field === "email") continue;

    const oldValue = user[field] || "";

    if (oldValue !== newValue) {
      changes[field] = {
        from: oldValue,
        to: newValue,
      };

      user[field] = newValue;
    }
  }

  if (Object.keys(changes).length === 0) {
    return user;
  }

  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000 && emailChanged) {
      throw new Error("This email address is already in use.");
    }

    throw error;
  }

  await createAuditLog({
    actor: userId,
    action: "member.profile.updated",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      changes,
      emailChanged,
    },
    req,
  });

  return user;
};
