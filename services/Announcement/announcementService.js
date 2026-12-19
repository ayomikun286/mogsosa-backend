import mongoose from "mongoose";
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



const validateAnnouncementYearSets = async (
    yearSetIds,
    user,
    isYearSetLeader
) => {
    if (!Array.isArray(yearSetIds) || yearSetIds.length === 0) {
        throw new Error("Please select at least one Class Set.");
    }

    // Remove duplicate IDs
    const uniqueIds = [...new Set(yearSetIds.map(String))];

    if (uniqueIds.some((id) => !mongoose.isValidObjectId(id))) {
        throw new Error("One or more selected Class Set IDs are invalid.");
    }

    const yearSets = await YearSet.find({
        _id: { $in: uniqueIds },
    }).select("_id leaders");

    if (yearSets.length !== uniqueIds.length) {
        throw new Error("One or more selected Class Sets were not found.");
    }

    // Year Set Leaders can only target their assigned Class Set.
    if (isYearSetLeader) {
        if (uniqueIds.length !== 1) {
            throw new Error(
                "Year Set Leaders can only select their assigned Class Set."
            );
        }

        const yearSet = yearSets[0];

        const isAssignedLeader = yearSet.leaders.some(
            (leaderId) =>
                leaderId.toString() === user._id.toString()
        );

        if (
            yearSet._id.toString() !== user.yearSetId?.toString() ||
            !isAssignedLeader
        ) {
            throw new Error(
                "You can only manage announcements for your assigned Class Set."
            );
        }
    }

    return yearSets.map((yearSet) => yearSet._id);
};

// Create an announcement

export const createAnnouncement = async (user, payload, req = null) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }

    if (!payload || typeof payload !== "object") {
        throw new Error("Announcement details are required.");
    }

    const isPro = user.roles?.includes("pro");
    const isYearSetLeader = user.roles?.includes("yearSetLeader");

    if (!isPro && !isYearSetLeader) {
        throw new Error(
            "You do not have permission to create announcements."
        );
    }

    const {
        title,
        summary = "",
        content,
        category,
        priority = "general",
        audience,
        yearSetIds = [],
        publishToPublicPage = false,
        image,
        documents = [],
        requiresExecutiveReview = false,
        action = "save_draft",
    } = payload;

    // Validate required content
    if (typeof title !== "string" || !title.trim()) {
        throw new Error("Announcement title is required.");
    }

    if (title.trim().length > 200) {
        throw new Error("Announcement title cannot exceed 200 characters.");
    }

    if (typeof content !== "string" || !content.trim()) {
        throw new Error("Announcement content is required.");
    }

    if (typeof summary !== "string" || summary.trim().length > 500) {
        throw new Error("Announcement summary cannot exceed 500 characters.");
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

    if (!validCategories.includes(category)) {
        throw new Error("Invalid announcement category.");
    }

    if (!validPriorities.includes(priority)) {
        throw new Error("Invalid announcement priority.");
    }

    if (!validAudiences.includes(audience)) {
        throw new Error("Invalid announcement audience.");
    }

    if (!["save_draft", "submit"].includes(action)) {
        throw new Error("Invalid announcement action.");
    }

    if (!Array.isArray(documents)) {
        throw new Error("Announcement documents must be an array.");
    }

    // Year Set Leader restrictions
    if (isYearSetLeader && !isPro && audience !== "class_set") {
        throw new Error(
            "Year Set Leaders can only create announcements for their own Class Set."
        );
    }

    let selectedYearSetIds = [];

    if (audience === "class_set") {
        selectedYearSetIds = await validateAnnouncementYearSets(
            yearSetIds,
            user,
            isYearSetLeader && !isPro
        );
    } else if (yearSetIds.length > 0) {
        throw new Error(
            "Class Sets can only be selected for Class Set announcements."
        );
    }

    // Public Class Set page visibility
    if (publishToPublicPage && audience !== "class_set") {
        throw new Error(
            "Public Class Set page visibility is only available for Class Set announcements."
        );
    }

    // Only PRO can request Executive Review.
    const executiveReviewRequired = isPro
        ? Boolean(requiresExecutiveReview)
        : false;

    // Determine announcement workflow.
    let status = "draft";

    if (action === "submit") {
        if (!isPro) {
            // Year Set Leader submissions go to PRO.
            status = "pending_pro_review";
        } else if (executiveReviewRequired) {
            // PRO can optionally send an announcement to Executive Review.
            status = "pending_executive_review";
        } else {
            // Normal PRO submissions are published immediately.
            status = "published";
        }
    }

    const isPublished = status === "published";
    const now = isPublished ? new Date() : null;

    const slug = await createUniqueSlug(title);

    const announcement = await Announcement.create({
        title: title.trim(),
        slug,
        summary: summary.trim(),
        content: content.trim(),
        category,
        priority,
        audience,
       yearSetIds: selectedYearSetIds,

        publishToPublicPage:
            audience === "class_set" && Boolean(publishToPublicPage),

        image: image || {},
        documents,

        requiresExecutiveReview: executiveReviewRequired,

        status,
        author: user._id,
        authorRole: isPro ? "pro" : "yearSetLeader",
        submittedAt: action === "submit" ? new Date() : null,

        // Publication details
        publicationStatus: isPublished ? "published" : "not_scheduled",
        publishedBy: isPublished ? user._id : null,
        publishedAt: now,
    });

    // Record announcement creation in the audit log.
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
            yearSetIds: announcement.yearSetIds,
            publishToPublicPage: announcement.publishToPublicPage,
            requiresExecutiveReview:
                announcement.requiresExecutiveReview,
            status: announcement.status,
            publicationStatus: announcement.publicationStatus,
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

    if (!payload || typeof payload !== "object") {
        throw new Error("Announcement details are required.");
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

    const {
        title,
        summary,
        content,
        category,
        priority,
        audience,
        yearSetIds,
        publishToPublicPage,
        image,
        documents,
        requiresExecutiveReview,
        action = "save_draft",
    } = payload;

    if (!["save_draft", "submit"].includes(action)) {
        throw new Error("Invalid announcement action.");
    }

    // Year Set Leader permissions
    if (!isPro) {
        if (
            announcement.audience !== "class_set" ||
            !announcement.yearSetIds?.length ||
            announcement.yearSetIds.length !== 1 ||
            announcement.yearSetIds[0].toString() !==
                user.yearSetId?.toString()
        ) {
            throw new Error(
                "You can only edit announcements belonging to your assigned Class Set."
            );
        }

        const yearSet = await YearSet.findOne({
            _id: announcement.yearSetIds[0],
            leaders: user._id,
        }).select("_id");

        if (!yearSet) {
            throw new Error(
                "You are not an authorised leader of this Class Set."
            );
        }

        if (!["draft", "changes_requested"].includes(announcement.status)) {
            throw new Error(
                "This announcement cannot be edited at its current review stage."
            );
        }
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

    if (!isPro && updatedAudience !== "class_set") {
        throw new Error(
            "Year Set Leaders can only manage Class Set announcements."
        );
    }

    // Validate Class Set selection
    let updatedYearSetIds = [];

    if (updatedAudience === "class_set") {
        const selectedIds =
            yearSetIds !== undefined
                ? yearSetIds
                : announcement.yearSetIds?.map(String) ?? [];

        updatedYearSetIds = await validateAnnouncementYearSets(
            selectedIds,
            user,
            isYearSetLeader && !isPro
        );
    } else if (
        yearSetIds !== undefined &&
        (!Array.isArray(yearSetIds) || yearSetIds.length > 0)
    ) {
        throw new Error(
            "Class Sets can only be selected for Class Set announcements."
        );
    }

    announcement.yearSetIds = updatedYearSetIds;

    // Validate and update title
    if (title !== undefined) {
        if (typeof title !== "string" || !title.trim()) {
            throw new Error("Announcement title is required.");
        }

        if (title.trim().length > 200) {
            throw new Error(
                "Announcement title cannot exceed 200 characters."
            );
        }

        if (title.trim() !== announcement.title) {
            announcement.slug = await createUniqueSlug(title);
        }

        announcement.title = title.trim();
    }

    // Validate and update summary
    if (summary !== undefined) {
        if (
            typeof summary !== "string" ||
            summary.trim().length > 500
        ) {
            throw new Error(
                "Announcement summary cannot exceed 500 characters."
            );
        }

        announcement.summary = summary.trim();
    }

    // Validate and update content
    if (content !== undefined) {
        if (typeof content !== "string" || !content.trim()) {
            throw new Error("Announcement content is required.");
        }

        announcement.content = content.trim();
    }

    // Validate and update category
    if (category !== undefined) {
        if (!validCategories.includes(category)) {
            throw new Error("Invalid announcement category.");
        }

        announcement.category = category;
    }

    // Validate and update priority
    if (priority !== undefined) {
        if (!validPriorities.includes(priority)) {
            throw new Error("Invalid announcement priority.");
        }

        announcement.priority = priority;
    }

    announcement.audience = updatedAudience;

    // Public Class Set page visibility
    if (publishToPublicPage !== undefined) {
        if (publishToPublicPage && updatedAudience !== "class_set") {
            throw new Error(
                "Public Class Set page visibility is only available for Class Set announcements."
            );
        }

        announcement.publishToPublicPage =
            updatedAudience === "class_set" &&
            Boolean(publishToPublicPage);
    } else if (updatedAudience !== "class_set") {
        announcement.publishToPublicPage = false;
    }

    // Update featured image
    if (image !== undefined) {
        announcement.image = image || {};
    }

    // Update supporting documents
    if (documents !== undefined) {
        if (!Array.isArray(documents)) {
            throw new Error("Documents must be an array.");
        }

        announcement.documents = documents;
    }

    // Only PRO can change the Executive Review requirement
    if (isPro && requiresExecutiveReview !== undefined) {
        announcement.requiresExecutiveReview =
            Boolean(requiresExecutiveReview);
    }

    // Capture previous publication state before changing workflow
    const wasPublished = announcement.status === "published";

    // Submission workflow
    if (action === "submit") {
        announcement.submittedAt = new Date();

        if (!isPro) {
            // Year Set Leader resubmission goes back to PRO
            announcement.status = "pending_pro_review";
            announcement.publicationStatus = "not_scheduled";
            announcement.scheduledPublishAt = null;
            announcement.scheduledBy = null;
            announcement.publishedBy = null;
            announcement.publishedAt = null;
        } else if (announcement.requiresExecutiveReview) {
            // PRO explicitly requests Executive Review
            announcement.status = "pending_executive_review";
            announcement.publicationStatus = "not_scheduled";
            announcement.scheduledPublishAt = null;
            announcement.scheduledBy = null;
            announcement.publishedBy = null;
            announcement.publishedAt = null;
        } else {
            // Normal PRO submission publishes immediately
            announcement.status = "published";
            announcement.publicationStatus = "published";
            announcement.publishedBy = user._id;

            if (!wasPublished || !announcement.publishedAt) {
                announcement.publishedAt = new Date();
            }

            announcement.scheduledPublishAt = null;
            announcement.scheduledBy = null;
        }
    } else if (!isPro) {
        // Year Set Leader saves an editable draft or requested changes
        announcement.status = "draft";
        announcement.publicationStatus = "not_scheduled";
        announcement.scheduledPublishAt = null;
        announcement.scheduledBy = null;
        announcement.publishedBy = null;
        announcement.publishedAt = null;
    }

    // Save announcement
    await announcement.save();

    // Record update in audit log
    await createAuditLog({
        actor: user,
        action:
            action === "submit"
                ? "announcement_updated_and_submitted"
                : "announcement_updated",
        resource: "announcement",
        resourceId: announcement._id,
        req,
        details: {
            title: announcement.title,
            audience: announcement.audience,
            yearSetIds: announcement.yearSetIds,
            status: announcement.status,
            publicationStatus: announcement.publicationStatus,
            publishToPublicPage: announcement.publishToPublicPage,
            requiresExecutiveReview:
                announcement.requiresExecutiveReview,
        },
    });

    return announcement;
};

