
import mongoose from "mongoose";
import SocialMediaLink from "../../models/SocialMediaLink.js";
import User from "../../models/User.js";
import YearSet from "../../models/YearSet/yearSet.js";
import { createAuditLog } from "../auditLog.service.js";

const VALID_PLATFORMS = [
  "facebook",
  "instagram",
  "whatsapp",
  "youtube",
  "telegram",
  "tiktok",
  "x",
  "linkedin",
  "other",
];

const ALLOWED_FIELDS = [
  "name",
  "platform",
  "url",
  "description",
];

// Get and validate active user
const getActor = async (userId) => {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new Error("Invalid user ID.");
  }

  const actor = await User.findById(userId).select(
    "roles yearSetId status"
  );

  if (!actor || actor.status !== "active") {
    throw new Error("Active user account required.");
  }

  return actor;
};

// Check privileged roles
const isPrivileged = (actor) => {
  return (
    actor.roles.includes("pro") ||
    actor.roles.includes("executive")
  );
};

// Check actual Class Set leadership
const isYearSetLeader = async (actor, yearSetId) => {
  if (!actor.roles.includes("yearSetLeader")) {
    return false;
  }

  if (!mongoose.Types.ObjectId.isValid(yearSetId)) {
    return false;
  }

  const yearSet = await YearSet.exists({
    _id: yearSetId,
    leaders: actor._id,
  });

  return Boolean(yearSet);
};

// Validate submitted link details
const validateLinkData = (data, { requireStructure = false } = {}) => {
  const cleanData = {};

  for (const field of ALLOWED_FIELDS) {
    if (data[field] !== undefined) {
      cleanData[field] =
        typeof data[field] === "string"
          ? data[field].trim()
          : data[field];
    }
  }

  if (requireStructure) {
    const structureType = data.structureType;

    if (
      !["national", "subNational", "yearSet"].includes(
        structureType
      )
    ) {
      throw new Error("Invalid social media structure type.");
    }

    cleanData.structureType = structureType;

    if (structureType === "yearSet") {
      if (!mongoose.Types.ObjectId.isValid(data.yearSet)) {
        throw new Error("A valid Class Set is required.");
      }

      cleanData.yearSet = data.yearSet;
    } else {
      cleanData.yearSet = null;
    }
  }

  if (
    requireStructure ||
    cleanData.name !== undefined
  ) {
    if (!cleanData.name) {
      throw new Error("Please provide the link name.");
    }
  }

  if (
    requireStructure ||
    cleanData.platform !== undefined
  ) {
    if (!VALID_PLATFORMS.includes(cleanData.platform)) {
      throw new Error("Invalid social media platform.");
    }
  }

  if (
    requireStructure ||
    cleanData.url !== undefined
  ) {
    if (!cleanData.url) {
      throw new Error("Please provide the social media URL.");
    }

    let parsedUrl;

    try {
      parsedUrl = new URL(cleanData.url);
    } catch {
      throw new Error("Please provide a valid URL.");
    }

    if (!["http:", "https:"].includes(parsedUrl.protocol)) {
      throw new Error("Only HTTP and HTTPS links are allowed.");
    }
  }

  if (
    cleanData.description !== undefined &&
    cleanData.description.length > 300
  ) {
    throw new Error("Description cannot exceed 300 characters.");
  }

  return cleanData;
};

// Ensure Year Set Leaders only manage their own Class Set
const verifyYearSetOwnership = async (actor, link) => {
  if (isPrivileged(actor)) {
    return true;
  }

  if (link.structureType !== "yearSet") {
    throw new Error(
      "You can only manage links belonging to your own Class Set."
    );
  }

  const ownsYearSet = await isYearSetLeader(
    actor,
    link.yearSet
  );

  if (!ownsYearSet) {
    throw new Error(
      "You are not authorised to manage this Class Set's links."
    );
  }

  return true;
};

// CREATE SOCIAL MEDIA LINK
export const createSocialMediaLink = async ({
  data,
  creatorId,
  req,
}) => {
  const actor = await getActor(creatorId);

  const cleanData = validateLinkData(data, {
    requireStructure: true,
  });

  // Class Set links require actual Class Set leadership
  if (cleanData.structureType === "yearSet") {
    const ownsYearSet = await isYearSetLeader(
      actor,
      cleanData.yearSet
    );

    if (!isPrivileged(actor) && !ownsYearSet) {
      throw new Error(
        "You can only submit links for your assigned Class Set."
      );
    }

    const yearSetExists = await YearSet.exists({
      _id: cleanData.yearSet,
    });

    if (!yearSetExists) {
      throw new Error("Class Set not found.");
    }
  }

  const privileged = isPrivileged(actor);

  const link = await SocialMediaLink.create({
    ...cleanData,
    createdBy: actor._id,
    status: privileged ? "approved" : "pending",
    reviewedBy: privileged ? actor._id : null,
    reviewedAt: privileged ? new Date() : null,
  });

  await createAuditLog({
    actor: actor._id,
    action: privileged
      ? "socialMediaLink.created_and_approved"
      : "socialMediaLink.created",
    resource: "SocialMediaLink",
    resourceId: link._id,
    details: {
      structureType: link.structureType,
      yearSet: link.yearSet,
      platform: link.platform,
      url: link.url,
      status: link.status,
    },
    req,
  });

  return {
    success: true,
    message: privileged
      ? "Social media link created and published successfully."
      : "Social media link submitted for approval.",
    link,
  };
};


// UPDATE SOCIAL MEDIA LINK
export const updateSocialMediaLink = async ({
  linkId,
  updates,
  editorId,
  req,
}) => {
  if (!mongoose.Types.ObjectId.isValid(linkId)) {
    throw new Error("Invalid social media link ID.");
  }

  const actor = await getActor(editorId);

  const link = await SocialMediaLink.findById(linkId);

  if (!link) {
    throw new Error("Social media link not found.");
  }

  await verifyYearSetOwnership(actor, link);

  const privileged = isPrivileged(actor);

  // Non-privileged users can only edit their own submissions
  if (!privileged && link.status !== "approved") {
    if (String(link.createdBy) !== String(actor._id)) {
      throw new Error(
        "You can only edit your own submitted links."
      );
    }
  }

  // Prevent replacing a link while another edit awaits review
  if (!privileged && link.pendingChanges) {
    throw new Error(
      "This link already has changes awaiting approval."
    );
  }

  const cleanUpdates = validateLinkData(updates);

  if (!Object.keys(cleanUpdates).length) {
    throw new Error("No valid changes provided.");
  }

  const before = {
    name: link.name,
    platform: link.platform,
    url: link.url,
    description: link.description,
  };

  // Privileged users update immediately
  if (privileged) {
    Object.assign(link, cleanUpdates);

    link.pendingChanges = null;
    link.reviewedBy = actor._id;
    link.reviewedAt = new Date();
    link.rejectionReason = "";

    await link.save();

    await createAuditLog({
      actor: actor._id,
      action: "socialMediaLink.updated",
      resource: "SocialMediaLink",
      resourceId: link._id,
      details: {
        before,
        after: {
          name: link.name,
          platform: link.platform,
          url: link.url,
          description: link.description,
        },
      },
      req,
    });

    return {
      success: true,
      message: "Social media link updated successfully.",
      link,
    };
  }

  // Approved links retain their public details until approval
  if (link.status === "approved") {
    link.pendingChanges = {
      ...before,
      ...cleanUpdates,
    };

    link.rejectionReason = "";

    await link.save();

    await createAuditLog({
      actor: actor._id,
      action: "socialMediaLink.changes_submitted",
      resource: "SocialMediaLink",
      resourceId: link._id,
      details: {
        before,
        proposedChanges: link.pendingChanges,
      },
      req,
    });

    return {
      success: true,
      message: "Changes submitted for approval. The existing public link remains unchanged.",
      link,
    };
  }

  // Editing an unapproved submission
  Object.assign(link, cleanUpdates);

  link.status = "pending";
  link.reviewedBy = null;
  link.reviewedAt = null;
  link.rejectionReason = "";

  await link.save();

  await createAuditLog({
    actor: actor._id,
    action: "socialMediaLink.updated",
    resource: "SocialMediaLink",
    resourceId: link._id,
    details: {
      before,
      after: {
        name: link.name,
        platform: link.platform,
        url: link.url,
        description: link.description,
      },
      status: "pending",
    },
    req,
  });

  return {
    success: true,
    message: "Link updated and submitted for approval.",
    link,
  };
};


// APPROVE NEW LINK OR PROPOSED CHANGES
export const approveSocialMediaLink = async ({
  linkId,
  reviewerId,
  req,
}) => {
  if (
    !mongoose.Types.ObjectId.isValid(linkId) ||
    !mongoose.Types.ObjectId.isValid(reviewerId)
  ) {
    throw new Error("Invalid link or reviewer ID.");
  }

  const actor = await getActor(reviewerId);

  if (!isPrivileged(actor)) {
    throw new Error(
      "Only the PRO or an Executive can approve social media links."
    );
  }

  const link = await SocialMediaLink.findById(linkId);

  if (!link) {
    throw new Error("Social media link not found.");
  }

  const reviewedAt = new Date();

  // APPROVE PROPOSED CHANGES TO AN EXISTING LINK
  if (link.pendingChanges) {
    const before = {
      name: link.name,
      platform: link.platform,
      url: link.url,
      description: link.description,
    };

    const proposedChanges = link.pendingChanges.toObject
      ? link.pendingChanges.toObject()
      : { ...link.pendingChanges };

    const updatedLink = await SocialMediaLink.findOneAndUpdate(
      {
        _id: linkId,
        updatedAt: link.updatedAt,
        pendingChanges: { $ne: null },
      },
      {
        $set: {
          name: proposedChanges.name,
          platform: proposedChanges.platform,
          url: proposedChanges.url,
          description: proposedChanges.description,
          pendingChanges: null,
          reviewedBy: actor._id,
          reviewedAt,
          rejectionReason: "",
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!updatedLink) {
      throw new Error(
        "This link has changed since it was loaded. Please refresh and try again."
      );
    }

    await createAuditLog({
      actor: actor._id,
      action: "socialMediaLink.changes_approved",
      resource: "SocialMediaLink",
      resourceId: updatedLink._id,
      details: {
        before,
        after: {
          name: updatedLink.name,
          platform: updatedLink.platform,
          url: updatedLink.url,
          description: updatedLink.description,
        },
      },
      req,
    });

    return {
      success: true,
      message: "Proposed changes approved and published successfully.",
      link: updatedLink,
    };
  }

  // APPROVE A NEW SUBMISSION
  if (link.status !== "pending") {
    throw new Error("This link is not awaiting approval.");
  }

  const approvedLink = await SocialMediaLink.findOneAndUpdate(
    {
      _id: linkId,
      status: "pending",
      updatedAt: link.updatedAt,
    },
    {
      $set: {
        status: "approved",
        reviewedBy: actor._id,
        reviewedAt,
        rejectionReason: "",
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!approvedLink) {
    throw new Error(
      "This link has changed since it was loaded. Please refresh and try again."
    );
  }

  await createAuditLog({
    actor: actor._id,
    action: "socialMediaLink.approved",
    resource: "SocialMediaLink",
    resourceId: approvedLink._id,
    details: {
      platform: approvedLink.platform,
      url: approvedLink.url,
      structureType: approvedLink.structureType,
      yearSet: approvedLink.yearSet,
    },
    req,
  });

  return {
    success: true,
    message: "Social media link approved and published successfully.",
    link: approvedLink,
  };
};





// REJECT NEW LINK OR PROPOSED CHANGES
export const rejectSocialMediaLink = async ({
  linkId,
  reviewerId,
  reason,
  req,
}) => {
  if (
    !mongoose.Types.ObjectId.isValid(linkId) ||
    !mongoose.Types.ObjectId.isValid(reviewerId)
  ) {
    throw new Error("Invalid link or reviewer ID.");
  }

  const actor = await getActor(reviewerId);

  if (!isPrivileged(actor)) {
    throw new Error(
      "Only the PRO or an Executive can reject social media links."
    );
  }

  const cleanReason = reason?.trim();

  if (!cleanReason) {
    throw new Error("Please provide a rejection reason.");
  }

  const link = await SocialMediaLink.findById(linkId);

  if (!link) {
    throw new Error("Social media link not found.");
  }

  // Reject proposed edits without removing the public link
  if (link.pendingChanges) {
    const rejectedChanges = link.pendingChanges.toObject
      ? link.pendingChanges.toObject()
      : link.pendingChanges;

    link.pendingChanges = null;
    link.reviewedBy = actor._id;
    link.reviewedAt = new Date();
    link.rejectionReason = cleanReason;

    await link.save();

    await createAuditLog({
      actor: actor._id,
      action: "socialMediaLink.changes_rejected",
      resource: "SocialMediaLink",
      resourceId: link._id,
      details: {
        rejectedChanges,
        reason: cleanReason,
        existingPublicLinkPreserved: true,
      },
      req,
    });

    return {
      success: true,
      message: "Proposed changes rejected. The existing public link remains unchanged.",
      link,
    };
  }

  if (link.status !== "pending") {
    throw new Error(
      "This link is not awaiting approval."
    );
  }

  link.status = "rejected";
  link.reviewedBy = actor._id;
  link.reviewedAt = new Date();
  link.rejectionReason = cleanReason;

  await link.save();

  await createAuditLog({
    actor: actor._id,
    action: "socialMediaLink.rejected",
    resource: "SocialMediaLink",
    resourceId: link._id,
    details: {
      reason: cleanReason,
      platform: link.platform,
      url: link.url,
    },
    req,
  });

  return {
    success: true,
    message: "Social media link rejected successfully.",
    link,
  };
};




export const getManagedSocialMediaLinks = async (userId) => {
  const actor = await getActor(userId);

  let filter = {};

  if (isPrivileged(actor)) {
    // PRO and Executive can manage all links.
    filter = {};
  } else if (actor.roles.includes("yearSetLeader")) {
    // Year Set Leaders can manage every link belonging to their Class Set.
    const yearSets = await YearSet.find({
      leaders: actor._id,
    }).select("_id");


    const yearSetIds = yearSets.map((yearSet) => yearSet._id);

    if (!yearSetIds.length) {
      return {
        success: true,
        count: 0,
        links: [],
      };
    }

    filter = {
      structureType: "yearSet",
      yearSet: { $in: yearSetIds },
    };
  } else {
    throw new Error("You are not authorized to manage social media links.");
  }

  const links = await SocialMediaLink.find(filter)
    .populate("yearSet", "name graduationYear")
    .populate("createdBy", "firstName lastName email roles")
    .populate("reviewedBy", "firstName lastName roles")
    .sort({
      status: 1,
      updatedAt: -1,
    })
    .lean();

  
  

  return {
    success: true,
    count: links.length,
    links,
  };
};

