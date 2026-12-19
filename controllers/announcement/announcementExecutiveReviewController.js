
import {
    approveAnnouncementByExecutive,
    requestExecutiveAnnouncementChanges,
    rejectAnnouncementByExecutive,
} from "../../services/Announcement/announcementExecutiveReviewService.js";



// Approve announcement
export const approveAnnouncementByExecutiveController = async (req, res) => {
    try {
        const announcement = await approveAnnouncementByExecutive(
            req.user,
            req.params.announcementId,
            req.body?.note || "",
            req
        );

        return res.status(200).json({
            success: true,
            message: "Announcement approved by Executive.",
            announcement,
        });
    } catch (error) {
        console.error("Executive approval error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to approve announcement.",
        });
    }
};

// Request changes
export const requestExecutiveAnnouncementChangesController = async (
    req,
    res
) => {
    try {
        const announcement = await requestExecutiveAnnouncementChanges(
            req.user,
            req.params.announcementId,
            req.body?.note,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Changes returned to PRO successfully.",
            announcement,
        });
    } catch (error) {
        console.error("Executive request changes error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to request changes.",
        });
    }
};


// Reject announcement
export const rejectAnnouncementByExecutiveController = async (req, res) => {
    try {
        const announcement = await rejectAnnouncementByExecutive(
            req.user,
            req.params.announcementId,
            req.body?.note,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Announcement rejected by Executive.",
            announcement,
        });
    } catch (error) {
        console.error("Executive rejection error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to reject announcement.",
        });
    }
};
