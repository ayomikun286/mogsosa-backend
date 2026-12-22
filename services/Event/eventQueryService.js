
import mongoose from "mongoose";
import Event from "../../models/Event/Event.js";
import YearSet from "../../models/YearSet/yearSet.js";

/* -------------------------------------------------------
   HELPERS
------------------------------------------------------- */

const getUserRoles = (user) =>
  Array.isArray(user?.roles) ? user.roles : [];

const verifyUser = (user) => {
  if (!user?._id) {
    throw new Error("Authentication is required.");
  }

  return getUserRoles(user);
};

const verifyYearSetLeader = async (user) => {
  if (!user.yearSetId) {
    throw new Error("You are not assigned to a Class Set.");
  }

  const yearSet = await YearSet.findOne({
    _id: user.yearSetId,
    leaders: user._id,
  })
    .select("_id")
    .lean();

  if (!yearSet) {
    throw new Error(
      "You are not recognised as a leader of your assigned Class Set."
    );
  }

  return yearSet;
};

const getPagination = (options = {}) => {
  const page = Math.max(1, Number(options.page) || 1);

  const limit = Math.min(
    50,
    Math.max(1, Number(options.limit) || 10)
  );

  return {
    page,
    limit,
    skip: (page - 1) * limit,
  };
};

const validStatuses = [
  "draft",
  "pending_pro_review",
  "published",
  "rejected",
  "cancelled",
  "archived",
];

const buildStatusFilter = (status) => {
  if (!status || status === "all") {
    return {};
  }

  if (!validStatuses.includes(status)) {
    throw new Error("Invalid event status filter.");
  }

  return { status };
};

/* -------------------------------------------------------
   SHARED EVENT QUERY
------------------------------------------------------- */

const queryEvents = async (filter, options = {}) => {
  const { page, limit, skip } = getPagination(options);

  const query = {
    ...filter,
    ...buildStatusFilter(options.status),
  };

  const [events, total] = await Promise.all([
    Event.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),

    Event.countDocuments(query),
  ]);

  return {
    events,
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
};










/* -------------------------------------------------------
   SHARED EVENT MANAGEMENT PAGE
   PRO, EXECUTIVE OR YEAR SET LEADER
------------------------------------------------------- */

export const getManageableEvents = async (
  user,
  options = {}
) => {
  const roles = verifyUser(user);

  const hasFullManagementAccess =
    roles.includes("pro") ||
    roles.includes("executive");

  // PRO and Executive share the same full event access.
  if (hasFullManagementAccess) {
    return queryEvents({}, options);
  }

  // Year Set Leader receives restricted event access.
  if (roles.includes("yearSetLeader")) {
    const yearSet = await verifyYearSetLeader(user);

    return queryEvents(
      {
        author: user._id,
        yearSetIds: yearSet._id,
      },
      options
    );
  }

  throw new Error(
    "You are not authorised to view these events."
  );
};

/* -------------------------------------------------------
   MANAGEMENT EVENT DETAILS
   PRO, EXECUTIVE OR YEAR SET LEADER
------------------------------------------------------- */

export const getManagedEventById = async (
  user,
  eventId
) => {
  const roles = verifyUser(user);

  if (!eventId || !mongoose.Types.ObjectId.isValid(eventId)) {
    throw new Error("A valid Event ID is required.");
  }

  const event = await Event.findById(eventId).lean();

  if (!event) {
    throw new Error("Event not found.");
  }

  const hasFullManagementAccess =
    roles.includes("pro") ||
    roles.includes("executive");

  if (hasFullManagementAccess) {
    return event;
  }

  if (!roles.includes("yearSetLeader")) {
    throw new Error(
      "You are not authorised to view this event."
    );
  }

  const yearSet = await verifyYearSetLeader(user);

  const isOwnEvent =
    String(event.author) === String(user._id);

  const belongsToAssignedSet = event.yearSetIds?.some(
    (id) => String(id) === String(yearSet._id)
  );

  if (!isOwnEvent || !belongsToAssignedSet) {
    throw new Error(
      "You are not authorised to view this event."
    );
  }

  return event;
};
