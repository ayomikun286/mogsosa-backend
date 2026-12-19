import Announcement from "../../models/announcement.js";

export const getPublicAnnouncementsService = async () => {
    const announcements = await Announcement.find({
        status: "published",
        $or: [
            {
                audience: "everyone",
            },
            {
                audience: "class_set",
                publishToPublicPage: true,
            },
        ],
    })
        .populate("yearSetIds", "name graduationYear")
        .sort({ publishedAt: -1, createdAt: -1 })
        .lean();

    return announcements;
};

export const getPublicAnnouncementBySlugService = async (slug) => {
    const announcement = await Announcement.findOne({
        slug,
        status: "published",
        $or: [
            {
                audience: "everyone",
            },
            {
                audience: "class_set",
                publishToPublicPage: true,
            },
        ],
    })
        .populate("yearSetIds", "name graduationYear")
        .lean();

    return announcement;
};