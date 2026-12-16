
import mongoose from "mongoose";
import User from "../../models/User.js";
import YearSet from "../../models/YearSet/yearSet.js";
import { generateAlumniId } from "../../utils/generateAlumniId.js";
import { createAuditLog } from "../auditLog.service.js";

import sendEmail from "../Email/emailService.js";
import memberApprovedTemplate from "../Email/templates/memberApprovedTemplate.js";
const VALID_REVIEW_STATUSES = [
  "pending_approval",
  "more_information_requested",
];

// Approve member
export const approveMember = async ({
  memberId,
  reviewerId,
  req,
}) => {
  if (
    !mongoose.Types.ObjectId.isValid(memberId) ||
    !mongoose.Types.ObjectId.isValid(reviewerId)
  ) {
    throw new Error("Invalid member or reviewer ID.");
  }

  const member = await User.findOne({
    _id: memberId,
    status: { $in: VALID_REVIEW_STATUSES },
  });

  if (!member) {
    throw new Error(
      "Application not found or is no longer awaiting approval."
    );
  }

const yearSet = await YearSet.findById(member.yearSetId)
  .select("name graduationYear");
  if (!yearSet) {

    throw new Error("Member's Year Set could not be found.");
  }

  const alumniId = await generateAlumniId(
    yearSet.graduationYear
  );

  const now = new Date();

  const approvedMember = await User.findOneAndUpdate(
    {
      _id: memberId,
      status: { $in: VALID_REVIEW_STATUSES },
      $or: [
        { alumniId: { $exists: false } },
        { alumniId: null },
      ],
    },
    {
      $set: {
        alumniId,
        status: "active",
        "approval.reviewedBy": reviewerId,
        "approval.reviewedAt": now,
        "approval.rejectionReason": "",
        "registration.approvedAt": now,
        "registration.rejectedAt": null,
      },
      $push: {
        "approval.history": {
          action: "approved",
          performedBy: reviewerId,
          message: "Application approved.",
        },
      },
    },
    {
      new: true,
      runValidators: true,
    }
  ).select("-password -passwordReset");

  if (!approvedMember) {
    throw new Error(
      "This application has already been reviewed. Please refresh and try again."
    );
  }

  // Record the approval.
  await createAuditLog({
    actor: reviewerId,
    action: "member.approved",
    resource: "User",
    resourceId: approvedMember._id,
    targetUser: approvedMember._id,
    details: {
      alumniId: approvedMember.alumniId,
      graduationYear: yearSet.graduationYear,
    },
    req,
  });

  // Send membership approval email.
try {
  const portalUrl = process.env.MEMBER_PORTAL_URL;

  if (!portalUrl) {
    throw new Error("MEMBER_PORTAL_URL is not configured.");
  }

  const html = memberApprovedTemplate({
    firstName: approvedMember.firstName,
    alumniId: approvedMember.alumniId,
    yearSetName: yearSet.name,
    graduationYear: yearSet.graduationYear,
    portalUrl,
    crestUrl: process.env.MOGSOSA_CREST_URL,
    schoolImageUrl: process.env.MOGSOSA_SCHOOL_IMAGE_URL,
  });

  await sendEmail({
    to: approvedMember.email,
    subject: "Congratulations! Your MOGSOSA Membership Has Been Approved",
    html,
  });
} catch (emailError) {
  console.error(
    `Approval email failed for member ${approvedMember._id}:`,
    emailError.message
  );
}

  return {
    success: true,
    message: "Member approved successfully.",
    member: approvedMember,
  };
};

// Request additional information
export const requestMoreInformation = async ({
  memberId,
  reviewerId,
  message,
  req,
}) => {
  if (
    !mongoose.Types.ObjectId.isValid(memberId) ||
    !mongoose.Types.ObjectId.isValid(reviewerId)
  ) {
    throw new Error("Invalid member or reviewer ID.");
  }

  const cleanMessage = message?.trim();

  if (!cleanMessage) {
    throw new Error("Please provide the information required.");
  }

  const member = await User.findOne({
    _id: memberId,
    status: { $in: VALID_REVIEW_STATUSES },
  });

  if (!member) {
    throw new Error(
      "Application not found or is no longer awaiting review."
    );
  }

  member.status = "more_information_requested";

  member.informationRequests.push({
    requestedBy: reviewerId,
    message: cleanMessage,
  });

  member.approval.history.push({
    action: "information_requested",
    performedBy: reviewerId,
    message: cleanMessage,
  });

  member.approval.reviewedBy = reviewerId;
  member.approval.reviewedAt = new Date();

  await member.save();

  // Record the information request.
  await createAuditLog({
    actor: reviewerId,
    action: "member.information_requested",
    resource: "User",
    resourceId: member._id,
    targetUser: member._id,
    details: {
      message: cleanMessage,
    },
    req,
  });

  return {
    success: true,
    message: "Additional information requested successfully.",
    member,
  };
};

// Reject application
export const rejectMember = async ({
  memberId,
  reviewerId,
  reason,
  req,
}) => {
  if (
    !mongoose.Types.ObjectId.isValid(memberId) ||
    !mongoose.Types.ObjectId.isValid(reviewerId)
  ) {
    throw new Error("Invalid member or reviewer ID.");
  }

  const cleanReason = reason?.trim();

  if (!cleanReason) {
    throw new Error("Please provide a rejection reason.");
  }

  const member = await User.findOne({
    _id: memberId,
    status: { $in: VALID_REVIEW_STATUSES },
  });

  if (!member) {
    throw new Error(
      "Application not found or is no longer awaiting review."
    );
  }

  member.status = "rejected";

  member.approval.reviewedBy = reviewerId;
  member.approval.reviewedAt = new Date();
  member.approval.rejectionReason = cleanReason;

  member.registration.rejectedAt = new Date();
  member.registration.approvedAt = null;

  member.approval.history.push({
    action: "rejected",
    performedBy: reviewerId,
    message: cleanReason,
  });

  await member.save();

  // Record the rejection.
  await createAuditLog({
    actor: reviewerId,
    action: "member.rejected",
    resource: "User",
    resourceId: member._id,
    targetUser: member._id,
    details: {
      reason: cleanReason,
    },
    req,
  });

  return {
    success: true,
    message: "Application rejected successfully.",
    member,
  };
};
