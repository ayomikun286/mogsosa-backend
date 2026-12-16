
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

const ALLOWED_PROFILE_FIELDS = [
  "firstName",
  "lastName",
  "otherNames",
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

      profileUpdates[field] = updates[field].trim();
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

  const user = await User.findById(userId);

  if (!user) {
    throw new Error("Member account not found.");
  }

  const changes = {};

  for (const [field, newValue] of Object.entries(profileUpdates)) {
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

  await user.save();

  await createAuditLog({
    actor: userId,
    action: "member.profile.updated",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      changes,
    },
    req,
  });

  return user;
};
