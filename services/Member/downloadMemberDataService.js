
import User from "../../models/User.js";

export const getMemberDataCopy = async (userId) => {
  const user = await User.findById(userId)
    .select(
      [
        "firstName",
        "lastName",
        "otherNames",
        "yearSetId",
        "startYear",
        "recognitionNote",
        "email",
        "alumniId",
        "phone",
        "country",
        "stateOrRegion",
        "profession",
        "bio",
        "preferredContact",
        "directoryVisibility",
        "roles",
        "emailVerified",
        "status",
        "registration",
        "approval",
        "informationRequests",
        "privacyConsent",
        "createdAt",
        "updatedAt",
      ].join(" ")
    )
    .populate({
      path: "yearSetId",
      select: "name graduationYear",
    })
    .populate({
      path: "approval.reviewedBy",
      select: "firstName lastName",
    })
    .populate({
      path: "approval.history.performedBy",
      select: "firstName lastName",
    })
    .populate({
      path: "informationRequests.requestedBy",
      select: "firstName lastName",
    })
    .lean();

  if (!user) {
    throw new Error("Member account not found.");
  }

  return {
    exportedAt: new Date().toISOString(),
    documentTitle: "MOGSOSA Member Data Copy",

    member: user,
  };
};
