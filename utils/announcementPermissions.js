
import YearSet from "../models/YearSet.js";

// PRO: Full association-wide announcement management
export const hasAssociationAnnouncementAccess = (user) => {
  return user?.roles?.includes("pro") || false;
};

// Executive: Review and approve submitted announcements
export const hasExecutiveReviewAccess = (user) => {
  return user?.roles?.includes("executive") || false;
};

// Year Set Leader: Access announcements for their assigned Class Set
export const hasYearSetAnnouncementAccess = async (
  user,
  yearSetId
) => {
  if (!user?.roles?.includes("yearSetLeader")) {
    return false;
  }

  if (!user?._id || !user?.yearSetId || !yearSetId) {
    return false;
  }

  // Ensure the requested Class Set is the user's own.
  if (user.yearSetId.toString() !== yearSetId.toString()) {
    return false;
  }

  // Confirm the user is officially assigned as a leader.
  const yearSet = await YearSet.findOne({
    _id: yearSetId,
    leaders: user._id,
  }).select("_id");

  return Boolean(yearSet);
};
