
import { createAnnouncement, updateAnnouncement } from "../../services/Announcement/announcementService.js";

// Create announcement
export const createAnnouncementController = async (req, res) => {
  try {
    const announcement = await createAnnouncement(
      req.user,
      req.body,
      req
    );

    return res.status(201).json({
      success: true,
      message:
        announcement.status === "draft"
          ? "Announcement saved as draft successfully."
          : "Announcement submitted successfully.",
      announcement,
    });
  } catch (error) {
    console.error("Create announcement error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.message || "Failed to create announcement.",
    });
  }
};








export const updateAnnouncementController = async (req, res) => {
    try {
        const announcement = await updateAnnouncement(
            req.user,
            req.params.announcementId,
            req.body,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Announcement updated successfully.",
            announcement,
        });
    } catch (error) {
        console.error("Update announcement error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.message || "Failed to update announcement.",
        });
    }
};
