
import {
  getAllMemberAnnouncements,
  getClassSetAnnouncements,
} from "../../services/Member/memberAnnouncementService.js";

// All association announcements
export const getAllMemberAnnouncementsController = async (req, res) => {
  try {
    const result = await getAllMemberAnnouncements(req.user, req.query);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch announcements.",
    });
  }
};

// Announcements for the member's own Class Set
export const getClassSetAnnouncementsController = async (req, res) => {
  try {
    const result = await getClassSetAnnouncements(req.user, req.query);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch Class Set announcements.",
    });
  }
};
