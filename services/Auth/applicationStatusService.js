
import User from "../../models/User.js";

export const getApplicationStatus = async (userId) => {
  const user = await User.findById(userId)
    .select(
      "firstName lastName otherNames email yearSetId status registration approval informationRequests"
    )
    .populate({
      path: "yearSetId",
      select: "name year",
    })
    .lean();

  if (!user) return null;

  return {
    applicant: {
      firstName: user.firstName,
      lastName: user.lastName,
      otherNames: user.otherNames || "",
      email: user.email,
    },

    yearSet: user.yearSetId
      ? {
          name: user.yearSetId.name || "",
          year: user.yearSetId.year || null,
        }
      : null,

    status: user.status,

    registration: {
      submittedAt: user.registration?.submittedAt || null,
    },

    approval: {
      reviewedAt: user.approval?.reviewedAt || null,
      rejectionReason: user.approval?.rejectionReason || "",
      history: (user.approval?.history || []).map((item) => ({
        action: item.action,
        message: item.message,
        createdAt: item.createdAt,
      })),
    },

    informationRequests: (user.informationRequests || []).map((item) => ({
      message: item.message,
      response: item.response,
      status: item.status,
      requestedAt: item.requestedAt,
      respondedAt: item.respondedAt,
    })),
  };
};
