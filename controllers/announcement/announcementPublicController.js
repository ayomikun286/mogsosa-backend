import {
    getPublicAnnouncementsService,
    getPublicAnnouncementBySlugService,
} from "../../services/announcement/announcementPublicService.js";

// Get all public announcements
export const getPublicAnnouncements = async (req, res) => {
    try {
        const announcements = await getPublicAnnouncementsService();

        return res.status(200).json({
            success: true,
            count: announcements.length,
            announcements,
        });
    } catch (error) {
        console.error("Get public announcements error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch public announcements.",
        });
    }
};

// Get one public announcement by slug
export const getPublicAnnouncementBySlug = async (req, res) => {
    try {
        const { slug } = req.params;

        const announcement =
            await getPublicAnnouncementBySlugService(slug);

        if (!announcement) {
            return res.status(404).json({
                success: false,
                message: "Announcement not found.",
            });
        }

        return res.status(200).json({
            success: true,
            announcement,
        });
    } catch (error) {
        console.error("Get public announcement by slug error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch announcement.",
        });
    }
};