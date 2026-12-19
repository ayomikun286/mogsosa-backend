
import {
    approveAnnouncement,
    requestAnnouncementChanges,
    rejectAnnouncement,
} from "../../services/Announcement/announcementReviewService.js";

// Approve announcement
export const approveAnnouncementController = async (req, res) => {
    try {
        const announcement = await approveAnnouncement(
            req.user,
            req.params.announcementId,
            req.body?.note || "",
            req
        );

        return res.status(200).json({
            success: true,
            message:
                announcement.status === "pending_executive_review"
                    ? "Announcement forwarded for Executive review."
                    : "Announcement approved successfully.",
            announcement,
        });
    } catch (error) {
        console.error("Approve announcement error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to approve announcement.",
        });
    }
};

// Request changes
export const requestAnnouncementChangesController = async (req, res) => {
    try {
        const announcement = await requestAnnouncementChanges(
            req.user,
            req.params.announcementId,
            req.body?.note,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Changes requested successfully.",
            announcement,
        });
    } catch (error) {
        console.error("Request announcement changes error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to request changes.",
        });
    }
};

// Reject announcement
export const rejectAnnouncementController = async (req, res) => {
    try {
        const announcement = await rejectAnnouncement(
            req.user,
            req.params.announcementId,
            req.body?.note,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Announcement rejected successfully.",
            announcement,
        });
    } catch (error) {
        console.error("Reject announcement error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to reject announcement.",
        });
    }
};
