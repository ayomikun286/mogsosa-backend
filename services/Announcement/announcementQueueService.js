
import Announcement from "../../models/announcement.js";

const VALID_STATUSES = [
  "draft",
  "pending_pro_review",
  "pending_executive_review",
  "changes_requested",
  "approved",
  "published",
  "rejected",
  "archived",
];

const VALID_CATEGORIES = [
  "general_news",
  "class_set_updates",
  "meetings_events",
  "welfare_information",
  "school_development",
  "heritage_history",
];

const validateQueueFilters = ({ status, category }, includeStatus = true) => {
  if (includeStatus && status && !VALID_STATUSES.includes(status)) {
    const error = new Error("Invalid announcement status.");
    error.statusCode = 400;
    throw error;
  }

  if (category && !VALID_CATEGORIES.includes(category)) {
    const error = new Error("Invalid announcement category.");
    error.statusCode = 400;
    throw error;
  }
};

const getPagination = (options) => {
  const page = Math.max(1, Number(options.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(options.limit) || 20));

  return { page, limit };
};

const buildQueueResponse = (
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

// Get announcements for PRO
export const getProAnnouncements = async (user, options = {}) => {
  if (!user?._id || !user.roles?.includes("pro")) {
    const error = new Error(
      "You do not have permission to access announcements."
    );
    error.statusCode = 403;
    throw error;
  }

  const { page, limit } = getPagination(options);

  const status = options.status || "";
  const category = options.category || "";

  validateQueueFilters({ status, category });

  // PRO can see every non-draft announcement,
  // but can only see drafts they created.
  const conditions = [
    {
      $or: [
        { status: { $ne: "draft" } },
        { status: "draft", author: user._id },
      ],
    },
  ];

  if (status) {
    conditions.push({ status });
  }

  if (category) {
    conditions.push({ category });
  }

  const filter = { $and: conditions };

  const [announcements, totalAnnouncements] = await Promise.all([
    Announcement.find(filter)
      .populate("author", "firstName lastName alumniId roles")
      .populate("yearSetIds", "name graduationYear")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Announcement.countDocuments(filter),
  ]);

  return buildQueueResponse(
    announcements,
    totalAnnouncements,
    page,
    limit
  );
};

// Get announcements awaiting Executive action
export const getExecutivePendingAnnouncements = async (
  user,
  options = {}
) => {
  if (!user?._id || !user.roles?.includes("executive")) {
    const error = new Error(
      "You do not have permission to access Executive announcements."
    );
    error.statusCode = 403;
    throw error;
  }

  const { page, limit } = getPagination(options);

  const category = options.category || "";

  validateQueueFilters({ category }, false);

  const filter = {
    status: "pending_executive_review",
    requiresExecutiveReview: true,
  };

  if (category) {
    filter.category = category;
  }

  const [announcements, totalAnnouncements] = await Promise.all([
    Announcement.find(filter)
      .populate("author", "firstName lastName alumniId roles")
      .populate("yearSetIds", "name graduationYear")
      .sort({ submittedAt: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Announcement.countDocuments(filter),
  ]);

  return buildQueueResponse(
    announcements,
    totalAnnouncements,
    page,
    limit
  );
};





// Get announcements created by a Year Set Leader
export const getYearSetLeaderAnnouncements = async (
  user,
  options = {}
) => {
  if (!user?._id || !user.roles?.includes("yearSetLeader")) {
    const error = new Error(
      "You do not have permission to access Class Set announcements."
    );
    error.statusCode = 403;
    throw error;
  }

  if (!user.yearSetId) {
    const error = new Error(
      "You are not assigned to a Class Set."
    );
    error.statusCode = 400;
    throw error;
  }

  const { page, limit } = getPagination(options);

  const status = options.status || "";
  const category = options.category || "";

  validateQueueFilters({ status, category });

  const filter = {
    author: user._id,
    audience: "class_set",
    yearSetIds: user.yearSetId,
  };

  if (status) {
    filter.status = status;
  }

  if (category) {
    filter.category = category;
  }

  const [announcements, totalAnnouncements] = await Promise.all([
    Announcement.find(filter)
      .populate("author", "firstName lastName alumniId roles")
      .populate("yearSetIds", "name graduationYear")
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),

    Announcement.countDocuments(filter),
  ]);

  return buildQueueResponse(
    announcements,
    totalAnnouncements,
    page,
    limit
  );
};