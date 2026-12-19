
import Announcement from "../../models/announcement.js";
import { createAuditLog } from "../auditLog.service.js";

// Confirm PRO permission
const verifyProAccess = (user) => {
    if (!user?._id || !user.roles?.includes("pro")) {
        throw new Error(
            "You do not have permission to review announcements."
        );
    }
};

// Find an announcement awaiting PRO review
const findPendingAnnouncement = async (announcementId) => {
    const announcement = await Announcement.findById(announcementId);

    if (!announcement) {
        throw new Error("Announcement not found.");
    }

    if (announcement.status !== "pending_pro_review") {
        throw new Error(
            "This announcement is not awaiting PRO review."
        );
    }

    return announcement;
};

// Approve or forward an announcement
export const approveAnnouncement = async (
    user,
    announcementId,
    note = "",
    req = null
) => {
    verifyProAccess(user);

    const announcement = await findPendingAnnouncement(announcementId);

    // Forward to Executive review if PRO requires it.
    if (announcement.requiresExecutiveReview) {
        announcement.status = "pending_executive_review";
    } else {
        announcement.status = "approved";
    }

    announcement.reviewedBy = user._id;
    announcement.reviewedAt = new Date();
    announcement.reviewNote = note.trim();

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: announcement.requiresExecutiveReview
            ? "announcement_forwarded_to_executive_review"
            : "announcement_approved_by_pro",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            previousStatus: "pending_pro_review",
            newStatus: announcement.status,
            requiresExecutiveReview:
                announcement.requiresExecutiveReview,
            reviewNote: announcement.reviewNote,
        },
    });

    return announcement;
};

// Request changes from the Year Set Leader
export const requestAnnouncementChanges = async (
    user,
    announcementId,
    note,
    req = null
) => {
    verifyProAccess(user);

    if (!note?.trim()) {
        throw new Error(
            "Please provide details of the changes required."
        );
    }

    const announcement = await findPendingAnnouncement(announcementId);

    announcement.status = "changes_requested";
    announcement.reviewedBy = user._id;
    announcement.reviewedAt = new Date();
    announcement.reviewNote = note.trim();

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: "announcement_changes_requested",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            previousStatus: "pending_pro_review",
            newStatus: announcement.status,
            reviewNote: announcement.reviewNote,
        },
    });

    return announcement;
};

// Reject an announcement
export const rejectAnnouncement = async (
    user,
    announcementId,
    note,
    req = null
) => {
    verifyProAccess(user);

    if (!note?.trim()) {
        throw new Error(
            "Please provide a reason for rejecting this announcement."
        );
    }

    const announcement = await findPendingAnnouncement(announcementId);

    announcement.status = "rejected";
    announcement.reviewedBy = user._id;
    announcement.reviewedAt = new Date();
    announcement.reviewNote = note.trim();

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: "announcement_rejected_by_pro",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            previousStatus: "pending_pro_review",
            newStatus: announcement.status,
            reviewNote: announcement.reviewNote,
        },
    });

    return announcement;
};
