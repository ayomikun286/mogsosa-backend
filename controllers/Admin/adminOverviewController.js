
import User from "../../models/User.js";
import Announcement from "../../models/announcement.js";
import YearSet from "../../models/YearSet/yearSet.js";

export const getAdminOverviewController = async (req, res) => {
    try {
        const userRoles = req.user.roles || [];

        const isAdmin = userRoles.includes("admin");
        const isExecutive = userRoles.includes("executive");
        const isYearSetLeader = userRoles.includes("yearSetLeader");
        const isPro = userRoles.includes("pro");

        if (!isAdmin && !isExecutive && !isYearSetLeader && !isPro) {
            return res.status(403).json({
                success: false,
                message: "You are not authorised to access this overview.",
            });
        }

        const isProDashboard =
            isPro && !isAdmin && !isExecutive && !isYearSetLeader;

        const isYearSetScope =
            isYearSetLeader && !isAdmin && !isExecutive;

        // Year Set Leaders only see their own Class Set.
        // PRO users see association-wide announcement statistics.
        const memberFilter = isYearSetScope
            ? { yearSetId: req.user.yearSetId }
            : {};

        const announcementFilter = isYearSetScope
            ? { yearSetId: req.user.yearSetId }
            : {};

        const [
            awaitingReview,
            awaitingApplicant,
            verifiedMembers,
            suspendedMembers,
            pendingProReview,
            pendingExecutiveReview,
            changesRequested,
            publishedAnnouncements,
            yearSet,
        ] = await Promise.all([
            isProDashboard
                ? Promise.resolve(null)
                : User.countDocuments({
                    ...memberFilter,
                    status: "pending_approval",
                }),

            isProDashboard
                ? Promise.resolve(null)
                : User.countDocuments({
                    ...memberFilter,
                    status: "more_information_requested",
                }),

            isProDashboard
                ? Promise.resolve(null)
                : User.countDocuments({
                    ...memberFilter,
                    status: "active",
                }),

            isProDashboard
                ? Promise.resolve(null)
                : User.countDocuments({
                    ...memberFilter,
                    status: "suspended",
                }),

            Announcement.countDocuments({
                ...announcementFilter,
                status: "pending_pro_review",
            }),

            Announcement.countDocuments({
                ...announcementFilter,
                status: "pending_executive_review",
            }),

            Announcement.countDocuments({
                ...announcementFilter,
                status: "changes_requested",
            }),

            Announcement.countDocuments({
                ...announcementFilter,
                status: "published",
            }),

            isYearSetScope
                ? YearSet.findById(req.user.yearSetId)
                    .select("name graduationYear status isRegistrationOpen")
                    .lean()
                : null,
        ]);

        if (isYearSetScope && !yearSet) {
            return res.status(404).json({
                success: false,
                message: "Your assigned Class Set could not be found.",
            });
        }

        return res.status(200).json({
            success: true,
            data: {
                scope: isYearSetScope ? "yearSet" : "association",
                view: isProDashboard ? "pro" : "management",
                yearSet,

                stats: {
                    awaitingReview,
                    awaitingApplicant,
                    verifiedMembers,
                    suspendedMembers,
                    pendingProReview,
                    pendingExecutiveReview,
                    changesRequested,
                    publishedAnnouncements,
                },
            },
        });
    } catch (error) {
        console.error("Admin overview error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve overview statistics.",
        });
    }
};
