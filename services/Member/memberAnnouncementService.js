
import Announcement from "../../models/announcement.js";

const VALID_CATEGORIES = [
  "general_news",
  "class_set_updates",
  "meetings_events",
  "welfare_information",
  "school_development",
  "heritage_history",
];

const getPagination = (options) => {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(options.limit) || 20));

  return { page, limit };
};

const buildAnnouncementResponse = (
  announcements,
  totalAnnouncements,
  page,
  limit
) => ({
  announcements,
  totalAnnouncements,
  currentPage: page,
  totalPages: Math.ceil(totalAnnouncements / limit),
  hasMore: page * limit < totalAnnouncements,
});




const validateCategory = (category) => {
  if (category && !VALID_CATEGORIES.includes(category)) {
    const error = new Error("Invalid announcement category.");
    error.statusCode = 400;
    throw error;
  }
};

const fetchAnnouncements = async (filter, options = {}) => {
  const { page, limit } = getPagination(options);

  const [announcements, totalAnnouncements] = await Promise.all([
    Announcement.find(filter)
      .populate("author", "firstName lastName")
      .populate("yearSetIds", "name graduationYear")
      .sort({ publishedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Announcement.countDocuments(filter),
  ]);

  return buildAnnouncementResponse(
    announcements,
    totalAnnouncements,
    page,
    limit
  );
};

// All announcements available to the logged-in member
export const getAllMemberAnnouncements = async (user, options = {}) => {
  if (!user?._id) {
    const error = new Error("Member information could not be verified.");
    error.statusCode = 403;
    throw error;
  }

  const category = options.category || "";
  validateCategory(category);

  const allowedAudiences = [
    { audience: "everyone" },
    { audience: "verified_members" },
  ];

  // Include announcements targeting the member's Class Set
  if (user.yearSetId) {
    allowedAudiences.push({
      audience: "class_set",
      yearSetIds: user.yearSetId,
    });
  }

  // Include executive-only announcements for executives
  if (user.roles?.includes("executive")) {
    allowedAudiences.push({
      audience: "executive_only",
    });
  }

  const filter = {
    status: "published",
    $or: allowedAudiences,
  };

  if (category) {
    filter.category = category;
  }

  return fetchAnnouncements(filter, options);
};

// Announcements for the member's own Class Set
export const getClassSetAnnouncements = async (user, options = {}) => {
  if (!user?._id || !user?.yearSetId) {
    const error = new Error(
      "Member Class Set information could not be verified."
    );
    error.statusCode = 403;
    throw error;
  }

  const category = options.category || "";
  validateCategory(category);

  const filter = {
    status: "published",
    audience: "class_set",
    yearSetIds: user.yearSetId,
  };

  if (category) {
    filter.category = category;
  }

  return fetchAnnouncements(filter, options);
};
