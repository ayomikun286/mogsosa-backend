
import Announcement from "../../models/announcement.js";
import YearSet from "../../models/YearSet/yearSet.js";
import { createAuditLog } from "../auditLog.service.js";
// Generate a URL-friendly slug
const generateSlug = (value) => {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
};

// Ensure the slug is unique
const createUniqueSlug = async (title) => {
    const baseSlug = generateSlug(title) || "announcement";

    let slug = baseSlug;
    let counter = 1;

    while (await Announcement.exists({ slug })) {
        slug = `${baseSlug}-${counter}`;
        counter++;
    }

    return slug;
};

// Create an announcement
export const createAnnouncement = async (user, payload, req = null) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }

    const isPro = user.roles?.includes("pro");
    const isYearSetLeader = user.roles?.includes("yearSetLeader");

    // Only PRO and Year Set Leaders can create announcements.
    if (!isPro && !isYearSetLeader) {
        throw new Error(
            "You do not have permission to create announcements."
        );
    }

    const {
        title,
        summary,
        content,
        category,
        priority = "general",
        audience,
        yearSetId,
        publishToPublicPage = false,
        image,
        documents = [],
        requiresExecutiveReview = false,
        action = "save_draft",
    } = payload;

    // Basic validation
    if (!title?.trim()) {
        throw new Error("Announcement title is required.");
    }

    if (!content?.trim()) {
        throw new Error("Announcement content is required.");
    }

    if (!category) {
        throw new Error("Announcement category is required.");
    }

    if (!audience) {
        throw new Error("Announcement audience is required.");
    }

    if (!["save_draft", "submit"].includes(action)) {
        throw new Error("Invalid announcement action.");
    }

    const validAudiences = [
        "everyone",
        "verified_members",
        "class_set",
        "executive_only",
    ];

    if (!validAudiences.includes(audience)) {
        throw new Error("Invalid announcement audience.");
    }

    // Class Set validation
    let selectedYearSetId = null;

 if (isYearSetLeader && !isPro && audience !== "class_set") {
            throw new Error(
                "Year Set Leaders can only create announcements for their own Class Set."
            );
        }

    if (audience === "class_set") {
        if (!yearSetId) {
            throw new Error("Please select a Class Set.");
        }

       

        const yearSet = await YearSet.findById(yearSetId).select(
            "_id leaders"
        );

        if (!yearSet) {
            throw new Error("Selected Class Set was not found.");
        }

        selectedYearSetId = yearSet._id;

        // Year Set Leaders can only create for their assigned set.
        if (isYearSetLeader && !isPro) {
            const isAssignedLeader = yearSet.leaders.some(
                (leaderId) => leaderId.toString() === user._id.toString()
            );

            if (
                user.yearSetId?.toString() !== yearSet._id.toString() ||
                !isAssignedLeader
            ) {
                throw new Error(
                    "You can only create announcements for your assigned Class Set."
                );
            }
        }
    } else if (yearSetId) {
        throw new Error(
            "A Class Set can only be selected for Class Set announcements."
        );
    }

    // Public Class Set page visibility
    if (publishToPublicPage && audience !== "class_set") {
        throw new Error(
            "Public Class Set page visibility is only available for Class Set announcements."
        );
    }

    // Only PRO can decide whether Executive review is required.
    const executiveReviewRequired = isPro
        ? Boolean(requiresExecutiveReview)
        : false;

    // Determine initial workflow status.
    let status = "draft";

    if (action === "submit") {
        if (isYearSetLeader && !isPro) {
            status = "pending_pro_review";
        } else if (executiveReviewRequired) {
            status = "pending_executive_review";
        } else {
            // PRO has approved it for publication.
            status = "approved";
        }
    }


    const slug = await createUniqueSlug(title);

    const announcement = await Announcement.create({
        title: title.trim(),
        slug,
        summary: summary?.trim() || "",
        content: content.trim(),
        category,
        priority,
        audience,
        yearSetId: selectedYearSetId,
        publishToPublicPage:
            audience === "class_set" && Boolean(publishToPublicPage),
        image: image || {},
        documents,
        requiresExecutiveReview: executiveReviewRequired,
        status,
        author: user._id,
        submittedAt: action === "submit" ? new Date() : null,
    });

    // Record announcement creation in the audit log
    await createAuditLog({
        actor: user,
        action:
            action === "submit"
                ? "announcement_submitted"
                : "announcement_draft_created",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            category: announcement.category,
            priority: announcement.priority,
            audience: announcement.audience,
            yearSetId: announcement.yearSetId,
            publishToPublicPage: announcement.publishToPublicPage,
            requiresExecutiveReview:
                announcement.requiresExecutiveReview,
            status: announcement.status,
        },
    });

    return announcement;
};





export const updateAnnouncement = async (
    user,
    announcementId,
    payload,
    req = null
) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }

    const isPro = user.roles?.includes("pro");
    const isYearSetLeader = user.roles?.includes("yearSetLeader");

    if (!isPro && !isYearSetLeader) {
        throw new Error(
            "You do not have permission to edit announcements."
        );
    }

    const announcement = await Announcement.findById(announcementId);

    if (!announcement) {
        throw new Error("Announcement not found.");
    }

    // Year Set Leader permissions
    if (!isPro) {
        if (
            announcement.audience !== "class_set" ||
            !announcement.yearSetId ||
            announcement.yearSetId.toString() !==
                user.yearSetId?.toString()
        ) {
            throw new Error(
                "You can only edit announcements belonging to your assigned Class Set."
            );
        }

        const yearSet = await YearSet.findOne({
            _id: announcement.yearSetId,
            leaders: user._id,
        }).select("_id");

        if (!yearSet) {
            throw new Error(
                "You are not an authorised leader of this Class Set."
            );
        }

        // Leaders can edit drafts or announcements returned for changes.
        if (!["draft", "changes_requested"].includes(announcement.status)) {
            throw new Error(
                "This announcement cannot be edited at its current review stage."
            );
        }
    }

    const {
        title,
        summary,
        content,
        category,
        priority,
        audience,
        yearSetId,
        publishToPublicPage,
        image,
        documents,
        requiresExecutiveReview,
        action = "save_draft",
    } = payload;

    if (!["save_draft", "submit"].includes(action)) {
        throw new Error("Invalid announcement action.");
    }

    const validCategories = [
        "general_news",
        "class_set_updates",
        "meetings_events",
        "welfare_information",
        "school_development",
        "heritage_history",
    ];

    const validPriorities = ["general", "urgent", "important"];

    const validAudiences = [
        "everyone",
        "verified_members",
        "class_set",
        "executive_only",
    ];

    const updatedAudience = audience ?? announcement.audience;

    if (!validAudiences.includes(updatedAudience)) {
        throw new Error("Invalid announcement audience.");
    }

    if (isYearSetLeader && !isPro && updatedAudience !== "class_set") {
        throw new Error(
            "Year Set Leaders can only manage Class Set announcements."
        );
    }

    const updatedYearSetId =
        updatedAudience === "class_set"
            ? yearSetId ?? announcement.yearSetId
            : null;

    if (updatedAudience === "class_set") {
        if (!updatedYearSetId) {
            throw new Error("Please select a Class Set.");
        }

        const yearSet = await YearSet.findById(updatedYearSetId)
            .select("_id leaders");

        if (!yearSet) {
            throw new Error("Selected Class Set was not found.");
        }

        if (!isPro) {
            if (
                updatedYearSetId.toString() !==
                    user.yearSetId?.toString() ||
                !yearSet.leaders.some(
                    (leaderId) =>
                        leaderId.toString() === user._id.toString()
                )
            ) {
                throw new Error(
                    "You can only manage announcements for your assigned Class Set."
                );
            }
        }

        announcement.yearSetId = yearSet._id;
    } else {
        if (yearSetId) {
            throw new Error(
                "A Class Set can only be selected for Class Set announcements."
            );
        }

        announcement.yearSetId = null;
    }

    if (title !== undefined) {
        if (!title.trim()) {
            throw new Error("Announcement title is required.");
        }

        if (title.trim().length > 200) {
            throw new Error("Announcement title cannot exceed 200 characters.");
        }

        if (title.trim() !== announcement.title) {
            announcement.slug = await createUniqueSlug(title);
        }

        announcement.title = title.trim();
    }

    if (summary !== undefined) {
        if (summary.trim().length > 500) {
            throw new Error("Announcement summary cannot exceed 500 characters.");
        }

        announcement.summary = summary.trim();
    }

    if (content !== undefined) {
        if (!content.trim()) {
            throw new Error("Announcement content is required.");
        }

        announcement.content = content.trim();
    }

    if (category !== undefined) {
        if (!validCategories.includes(category)) {
            throw new Error("Invalid announcement category.");
        }

        announcement.category = category;
    }

    if (priority !== undefined) {
        if (!validPriorities.includes(priority)) {
            throw new Error("Invalid announcement priority.");
        }

        announcement.priority = priority;
    }

    announcement.audience = updatedAudience;

    if (publishToPublicPage !== undefined) {
        announcement.publishToPublicPage =
            updatedAudience === "class_set" &&
            Boolean(publishToPublicPage);
    } else if (updatedAudience !== "class_set") {
        announcement.publishToPublicPage = false;
    }

    if (image !== undefined) {
        announcement.image = image;
    }

    if (documents !== undefined) {
        if (!Array.isArray(documents)) {
            throw new Error("Documents must be an array.");
        }

        announcement.documents = documents;
    }

    // Only PRO can change this setting.
    if (isPro && requiresExecutiveReview !== undefined) {
        announcement.requiresExecutiveReview =
            Boolean(requiresExecutiveReview);
    }

    // Update submission workflow.
    if (action === "submit") {
        if (!isPro) {
            announcement.status = "pending_pro_review";
        } else if (announcement.requiresExecutiveReview) {
            announcement.status = "pending_executive_review";
        } else {
            announcement.status = "approved";
        }

        announcement.submittedAt = new Date();

        // A new review is required before publication.
        announcement.publicationStatus = "not_scheduled";
        announcement.scheduledPublishAt = null;
        announcement.scheduledBy = null;
    } else if (!isPro) {
        announcement.status = "draft";
    }

    await announcement.save();

    await createAuditLog({
        actor: user,
        action: action === "submit"
            ? "announcement_updated_and_submitted"
            : "announcement_updated",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            audience: announcement.audience,
            yearSetId: announcement.yearSetId,
            status: announcement.status,
            requiresExecutiveReview:
                announcement.requiresExecutiveReview,
        },
    });

    return announcement;
};
