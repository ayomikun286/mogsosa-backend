
import Announcement from "../../models/announcement.js";
import { createAuditLog } from "../auditLog.service.js";

// Confirm Executive permission
const verifyExecutiveAccess = (user) => {
    if (!user?._id || !user.roles?.includes("executive")) {
        throw new Error(
            "You do not have permission to review announcements as an Executive."
        );
    }
};

// Find an announcement awaiting Executive review
const findPendingExecutiveAnnouncement = async (announcementId) => {
    const announcement = await Announcement.findById(announcementId);

    if (!announcement) {
        throw new Error("Announcement not found.");
    }

    if (announcement.status !== "pending_executive_review") {
        throw new Error(
            "This announcement is not awaiting Executive review."
        );
    }

    if (!announcement.requiresExecutiveReview) {
        throw new Error(
            "This announcement was not marked for Executive review."
        );
    }

    return announcement;
};

// Approve announcement
export const approveAnnouncementByExecutive = async (
    user,
    announcementId,
    note = "",
    req = null
) => {
    verifyExecutiveAccess(user);

    const announcement = await findPendingExecutiveAnnouncement(
        announcementId
    );

    announcement.status = "approved";
    announcement.executiveReview = {
        reviewedBy: user._id,
        reviewedAt: new Date(),
        note: note.trim(),
    };

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: "announcement_approved_by_executive",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            previousStatus: "pending_executive_review",
            newStatus: "approved",
            reviewNote: note.trim(),
        },
    });

    return announcement;
};

// Request changes from PRO
export const requestExecutiveAnnouncementChanges = async (
    user,
    announcementId,
    note,
    req = null
) => {
    verifyExecutiveAccess(user);

    if (!note?.trim()) {
        throw new Error(
            "Please provide details of the changes required."
        );
    }

    const announcement = await findPendingExecutiveAnnouncement(
        announcementId
    );

    // Return to PRO for attention.
    announcement.status = "pending_pro_review";

    announcement.executiveReview = {
        reviewedBy: user._id,
        reviewedAt: new Date(),
        note: note.trim(),
    };

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: "announcement_changes_requested_by_executive",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            previousStatus: "pending_executive_review",
            newStatus: "pending_pro_review",
            reviewNote: note.trim(),
        },
    });

    return announcement;
};

// Reject announcement
export const rejectAnnouncementByExecutive = async (
    user,
    announcementId,
    note,
    req = null
) => {
    verifyExecutiveAccess(user);

    if (!note?.trim()) {
        throw new Error(
            "Please provide a reason for rejecting this announcement."
        );
    }

    const announcement = await findPendingExecutiveAnnouncement(
        announcementId
    );

    announcement.status = "rejected";

    announcement.executiveReview = {
        reviewedBy: user._id,
        reviewedAt: new Date(),
        note: note.trim(),
    };

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: "announcement_rejected_by_executive",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            previousStatus: "pending_executive_review",
            newStatus: "rejected",
            reviewNote: note.trim(),
        },
    });

    return announcement;
};



