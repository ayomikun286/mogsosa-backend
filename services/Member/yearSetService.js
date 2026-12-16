import User from "../../models/User.js";

export const getMemberYearSet = async (userId) => {
  const member = await User.findById(userId)
    .select("yearSetId status emailVerified")
    .populate({
      path: "yearSetId",
      select: "name graduationYear status description leaders",
      populate: {
        path: "leaders",
        select: "firstName lastName alumniId",
        match: {
          status: "active",
          emailVerified: true,
        },
      },
    })
    .lean();

  if (!member || member.status !== "active" || !member.emailVerified) {
    throw new Error("Verified member account required.");
  }

  if (!member.yearSetId) {
    throw new Error("Your Class Set could not be found.");
  }

  const yearSet = member.yearSetId;

  return {
    _id: yearSet._id,
    name: yearSet.name,
    graduationYear: yearSet.graduationYear,
    status: yearSet.status,
    description: yearSet.description || "",
    leaders: (yearSet.leaders || []).map((leader) => ({
      _id: leader._id,
      firstName: leader.firstName,
      lastName: leader.lastName,
      alumniId: leader.alumniId || "",
    })),
  };
};