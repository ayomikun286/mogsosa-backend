
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

const ALLOWED_VISIBILITY_FIELDS = {
  listedInDirectory: ["boolean"],
  townAndCountry: ["all", "set", "me"],
  profession: ["all", "set", "me"],
  shortBio: ["all", "set", "me"],
};

export const updateDirectoryVisibility = async (userId, updates, req) => {
  if (!updates || typeof updates !== "object" || Array.isArray(updates)) {
    throw new Error("Invalid visibility preferences.");
  }

  const visibilityUpdates = {};

  for (const [field, value] of Object.entries(updates)) {
    if (!Object.prototype.hasOwnProperty.call(ALLOWED_VISIBILITY_FIELDS, field)) {
      throw new Error(`Invalid visibility field: ${field}.`);
    }

    const allowedValues = ALLOWED_VISIBILITY_FIELDS[field];

    if (field === "listedInDirectory") {
      if (typeof value !== "boolean") {
        throw new Error("listedInDirectory must be a boolean.");
      }
    } else if (!allowedValues.includes(value)) {
      throw new Error(`Invalid value for ${field}.`);
    }

    visibilityUpdates[field] = value;
  }

  if (Object.keys(visibilityUpdates).length === 0) {
    throw new Error("No visibility preferences provided.");
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new Error("Member account not found.");
  }

  const currentVisibility = user.directoryVisibility?.toObject
    ? user.directoryVisibility.toObject()
    : user.directoryVisibility || {};

  const changes = {};

  for (const [field, newValue] of Object.entries(visibilityUpdates)) {
    const oldValue = currentVisibility[field] ??
      ALLOWED_VISIBILITY_FIELDS[field] === "boolean"
        ? true
        : field === "shortBio"
          ? "set"
          : "all";

    if (oldValue !== newValue) {
      changes[field] = {
        from: oldValue,
        to: newValue,
      };

      user.set(`directoryVisibility.${field}`, newValue);
    }
  }

  if (Object.keys(changes).length === 0) {
    return user.directoryVisibility;
  }

  await user.save();

  await createAuditLog({
    actor: userId,
    action: "member.directory_visibility.updated",
    resource: "User",
    resourceId: user._id,
    targetUser: user._id,
    details: {
      changes,
    },
    req,
  });

  return user.directoryVisibility;
};

