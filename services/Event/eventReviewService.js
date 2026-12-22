
import Event from "../../models/Event/Event.js";
import { createAuditLog } from "../auditLog.service.js";

/* -------------------------------------------------------
   HELPERS
------------------------------------------------------- */

const getUserRoles = (user) =>
  Array.isArray(user?.roles) ? user.roles : [];

const verifyReviewAccess = (user) => {
  if (!user?._id) {
    throw new Error("Authentication is required.");
  }

  const roles = getUserRoles(user);

  const isPro = roles.includes("pro");
  const isExecutive = roles.includes("executive");

  if (!isPro && !isExecutive) {
    throw new Error("You are not authorised to review events.");
  }
};

const findPendingEvent = async (eventId) => {
  if (!eventId) {
    throw new Error("Event ID is required.");
  }

  const event = await Event.findById(eventId);

  if (!event) {
    throw new Error("Event not found.");
  }

  if (event.status !== "pending_pro_review") {
    throw new Error("This event is not awaiting review.");
  }

  return event;
};

const validateReviewNote = (note) => {
  if (note === undefined || note === null) {
    return "";
  }

  if (typeof note !== "string") {
    throw new Error("Review note must be a string.");
  }

  return note.trim();
};

// =======================================================================//












/* -------------------------------------------------------
   APPROVE AND PUBLISH EVENT
   PRO or Executive
------------------------------------------------------- */

export const approveAndPublishEvent = async (
  user,
  eventId,
  req = null
) => {
  verifyReviewAccess(user);

  const event = await findPendingEvent(eventId);
  const now = new Date();

  event.status = "published";

  event.reviewedBy = user._id;
  event.reviewedAt = now;
  event.reviewNote = "";

  event.publicationStatus = "published";
  event.publishedBy = user._id;
  event.publishedAt = now;

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_approved_and_published",
    resource: "event",
    resourceId: event._id,
    req,
    details: {
      title: event.title,
      previousStatus: "pending_pro_review",
      newStatus: "published",
    },
  });

  return event;
};










/* -------------------------------------------------------
   REJECT EVENT
   PRO or Executive
------------------------------------------------------- */

export const rejectEvent = async (
  user,
  eventId,
  reviewNote = "",
  req = null
) => {
  verifyReviewAccess(user);

  const event = await findPendingEvent(eventId);

  const note = validateReviewNote(reviewNote);
  const now = new Date();

  event.status = "rejected";

  event.reviewedBy = user._id;
  event.reviewedAt = now;
  event.reviewNote = note;

  event.publicationStatus = "not_scheduled";
  event.publishedBy = null;
  event.publishedAt = null;

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_rejected",
    resource: "event",
    resourceId: event._id,
    req,
    details: {
      title: event.title,
      previousStatus: "pending_pro_review",
      newStatus: "rejected",
      reviewNote: note,
    },
  });

  return event;
};









/* -------------------------------------------------------
   CANCEL PUBLISHED EVENT
   PRO or Executive
------------------------------------------------------- */

export const cancelEvent = async (
  user,
  eventId,
  cancellationReason = "",
  req = null
) => {
  verifyReviewAccess(user);

  if (!eventId) {
    throw new Error("Event ID is required.");
  }

  const event = await Event.findById(eventId);

  if (!event) {
    throw new Error("Event not found.");
  }

  if (event.status !== "published") {
    throw new Error(
      "Only published events can be cancelled."
    );
  }

  const reason = validateReviewNote(cancellationReason);

  if (!reason) {
    throw new Error(
      "A cancellation reason is required."
    );
  }

  const now = new Date();

  event.status = "cancelled";

  event.cancelledBy = user._id;
  event.cancelledAt = now;
  event.cancellationReason = reason;

  event.publicationStatus = "not_scheduled";
  event.publishedBy = null;
  event.publishedAt = null;

  await event.save();

  await createAuditLog({
    actor: user._id,
    action: "event_cancelled",
    resource: "event",
    resourceId: event._id,
    req,
    details: {
      title: event.title,
      previousStatus: "published",
      newStatus: "cancelled",
      cancellationReason: reason,
    },
  });

  return event;
};