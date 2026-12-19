
import mongoose from "mongoose";
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

export const submitInformationResponseService = async ({
  applicantId,
  response,
  req,
}) => {
  if (!mongoose.Types.ObjectId.isValid(applicantId)) {
    throw new Error("Invalid applicant ID.");
  }

  const cleanResponse = response?.trim();

  if (!cleanResponse) {
    throw new Error("Please provide your response.");
  }

  if (cleanResponse.length > 500) {
    throw new Error("Your response cannot exceed 500 characters.");
  }

  const applicant = await User.findOne({
    _id: applicantId,
    status: "more_information_requested",
  });

  if (!applicant) {
    throw new Error(
      "Application not found or additional information is no longer required."
    );
  }

  const pendingRequest = applicant.informationRequests.find(
    (request) => request.status === "pending"
  );

  if (!pendingRequest) {
    throw new Error("There is no pending information request to answer.");
  }

  pendingRequest.response = cleanResponse;
  pendingRequest.status = "answered";
  pendingRequest.respondedAt = new Date();

  // Return the application to the approval queue.
  applicant.status = "pending_approval";

  applicant.approval.history.push({
    action: "information_submitted",
    performedBy: applicant._id,
    message: cleanResponse,
  });

  await applicant.save();

  // Record the applicant's response activity.
  await createAuditLog({
    actor: applicant._id,
    action: "member.information_submitted",
    resource: "User",
    resourceId: applicant._id,
    targetUser: applicant._id,
    details: {
      informationRequestId: pendingRequest._id,
      responseLength: cleanResponse.length,
    },
    req,
  });

  return {
    success: true,
    message: "Your response has been submitted successfully.",
  };
};
