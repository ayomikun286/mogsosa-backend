import {
  getProAnnouncements,
  getExecutivePendingAnnouncements,
} from "../../services/Announcement/announcementQueueService.js";



// PRO announcement queue
export const getProAnnouncementsController = async (req, res) => {
  try {
    const result = await getProAnnouncements(req.user, req.query);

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

// Executive pending announcement queue
export const getExecutivePendingAnnouncementsController = async (
  req,
  res
) => {
  try {
    const result = await getExecutivePendingAnnouncements(
      req.user,
      req.query
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Failed to fetch Executive announcements.",
    });
  }
};
