
import mongoose from "mongoose";
import Event from "../../models/Event/Event.js";
import YearSet from "../../models/YearSet/yearSet.js";
import { createAuditLog } from "../auditLog.service.js";

// ======================================================
// HELPERS
// ======================================================

// Generate a URL-friendly slug
const generateSlug = (value) => {
    return value
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
};

// Ensure slug is unique
const createUniqueSlug = async (title, excludeId = null) => {
    const baseSlug = generateSlug(title) || "event";

    let slug = baseSlug;
    let counter = 1;

    while (
        await Event.exists({
            slug,
            ...(excludeId ? { _id: { $ne: excludeId } } : {}),
        })
    ) {
        slug = `${baseSlug}-${counter}`;
        counter++;
    }

    return slug;
};

// Determine user permissions
const getEventPermissions = (user) => {
    const roles = Array.isArray(user?.roles) ? user.roles : [];

    const isPro = roles.includes("pro");
    const isExecutive = roles.includes("executive");
    const isYearSetLeader = roles.includes("yearSetLeader");

    return {
        isPro,
        isExecutive,
        isYearSetLeader,
        canManageAllEvents: isPro || isExecutive,
        isRestrictedYearSetLeader:
            isYearSetLeader && !isPro && !isExecutive,
    };
};

// Validate selected Class Sets
const validateEventYearSets = async (
    yearSetIds,
    user,
    isRestrictedYearSetLeader
) => {
    if (!Array.isArray(yearSetIds) || yearSetIds.length === 0) {
        throw new Error("Please select at least one Class Set.");
    }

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

    if (isRestrictedYearSetLeader) {
        if (uniqueIds.length !== 1) {
            throw new Error(
                "Year Set Leaders can only select their assigned Class Set."
            );
        }

        const yearSet = yearSets[0];

        const isAssignedLeader = yearSet.leaders.some(
            (leaderId) => leaderId.toString() === user._id.toString()
        );

        if (
            yearSet._id.toString() !== user.yearSetId?.toString() ||
            !isAssignedLeader
        ) {
            throw new Error(
                "You can only manage events for your assigned Class Set."
            );
        }
    }

    return yearSets.map((yearSet) => yearSet._id);
};

// Validate event dates
const validateEventDates = (startAt, endAt) => {
    const start = new Date(startAt);
    const end = new Date(endAt);

    if (
        !startAt ||
        !endAt ||
        Number.isNaN(start.getTime()) ||
        Number.isNaN(end.getTime())
    ) {
        throw new Error("Valid event start and end dates are required.");
    }

    if (end <= start) {
        throw new Error("Event end time must be after its start time.");
    }

    return { start, end };
};

// Validate event format and location
const validateEventLocation = (format, venue, onlineMeeting) => {
    const validFormats = ["in_person", "virtual", "hybrid"];

    if (!validFormats.includes(format)) {
        throw new Error("Invalid event format.");
    }

    if (["in_person", "hybrid"].includes(format)) {
        if (!venue?.name?.trim() && !venue?.address?.trim()) {
            throw new Error(
                "A physical venue is required for in-person and hybrid events."
            );
        }
    }

    if (["virtual", "hybrid"].includes(format)) {
        if (
            onlineMeeting?.joiningUrl &&
            !/^https?:\/\/\S+$/i.test(onlineMeeting.joiningUrl.trim())
        ) {
            throw new Error("Please provide a valid online meeting URL.");
        }
    }
};

// Validate programme
const validateProgramme = (programme) => {
    if (!Array.isArray(programme)) {
        throw new Error("Event programme must be an array.");
    }

    for (const item of programme) {
        if (!item || typeof item.item !== "string" || !item.item.trim()) {
            throw new Error("Every programme item must have a description.");
        }
    }

    return programme.map((item) => ({
        time: typeof item.time === "string" ? item.time.trim() : "",
        item: item.item.trim(),
    }));
};

// Validate event content
const validateEventContent = ({
    title,
    subtitle,
    description,
    eventType,
    audience,
    registrationEnabled,
    capacity,
    registrationDeadline,
    programme,
}) => {
    if (typeof title !== "string" || !title.trim()) {
        throw new Error("Event title is required.");
    }

    if (title.trim().length > 200) {
        throw new Error("Event title cannot exceed 200 characters.");
    }

    if (
        typeof subtitle !== "string" ||
        subtitle.trim().length > 500
    ) {
        throw new Error("Event subtitle cannot exceed 500 characters.");
    }

    if (typeof description !== "string" || !description.trim()) {
        throw new Error("Event description is required.");
    }

    const validEventTypes = [
        "general_meeting",
        "executive_meeting",
        "quarterly_meeting",
        "agm",
        "webinar",
        "reunion",
        "social_gathering",
        "briefing",
        "other",
    ];

    const validAudiences = [
        "everyone",
        "verified_members",
        "class_set",
        "executive_only",
    ];

    if (!validEventTypes.includes(eventType)) {
        throw new Error("Invalid event type.");
    }

    if (!validAudiences.includes(audience)) {
        throw new Error("Invalid event audience.");
    }

    if (typeof registrationEnabled !== "boolean") {
        throw new Error("Invalid registration setting.");
    }

    if (
        capacity !== undefined &&
        capacity !== null &&
        capacity !== "" &&
        (!Number.isInteger(Number(capacity)) || Number(capacity) < 1)
    ) {
        throw new Error("Event capacity must be a positive whole number.");
    }

    if (
        registrationDeadline &&
        Number.isNaN(new Date(registrationDeadline).getTime())
    ) {
        throw new Error("Invalid registration deadline.");
    }

    if (programme !== undefined) {
        validateProgramme(programme);
    }
};

// Determine submission status
const getSubmissionStatus = (isRestrictedYearSetLeader) => {
    return isRestrictedYearSetLeader
        ? "pending_pro_review"
        : "published";
};

// Clear publication metadata
const clearPublicationMetadata = (event) => {
    event.publicationStatus = "not_scheduled";
    event.publishedBy = null;
    event.publishedAt = null;
};

// Clear previous review metadata
const clearReviewMetadata = (event) => {
    event.reviewedBy = null;
    event.reviewedAt = null;
    event.reviewNote = "";
};

// ======================================================
// CREATE EVENT
// ======================================================








export const createEvent = async (user, payload, req = null) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }

    if (!payload || typeof payload !== "object") {
        throw new Error("Event details are required.");
    }

    const {
        isPro,
        isExecutive,
        canManageAllEvents,
        isRestrictedYearSetLeader,
    } = getEventPermissions(user);

    if (!canManageAllEvents && !isRestrictedYearSetLeader) {
        throw new Error("You do not have permission to create events.");
    }

    const {
        title,
        subtitle = "",
        description,
        eventType,
        format,
        startAt,
        endAt,
        timezone = "Africa/Lagos",
        venue = {},
        onlineMeeting = {},
        audience,
        yearSetIds = [],
        registrationEnabled = true,
        capacity = null,
        registrationDeadline = null,
        registrationNote = "",
        programme = [],
        programmeNote = "",
        action = "save_draft",
    } = payload;

    if (!["save_draft", "submit"].includes(action)) {
        throw new Error("Invalid event action.");
    }

    validateEventContent({
        title,
        subtitle,
        description,
        eventType,
        audience,
        registrationEnabled,
        capacity,
        registrationDeadline,
        programme,
    });

    const { start, end } = validateEventDates(startAt, endAt);

    validateEventLocation(format, venue, onlineMeeting);

    // Year Set Leader restrictions
    if (
        isRestrictedYearSetLeader &&
        audience !== "class_set"
    ) {
        throw new Error(
            "Year Set Leaders can only create events for their assigned Class Set."
        );
    }

    let selectedYearSetIds = [];

    if (audience === "class_set") {
        selectedYearSetIds = await validateEventYearSets(
            yearSetIds,
            user,
            isRestrictedYearSetLeader
        );
    } else if (
        !Array.isArray(yearSetIds) ||
        yearSetIds.length > 0
    ) {
        throw new Error(
            "Class Sets can only be selected for Class Set events."
        );
    }

    const slug = await createUniqueSlug(title);

    const authorRole = isPro
        ? "pro"
        : isExecutive
            ? "executive"
            : "yearSetLeader";

    const isSubmitting = action === "submit";

    const status = isSubmitting
        ? getSubmissionStatus(isRestrictedYearSetLeader)
        : "draft";

    const isPublished = status === "published";
    const now = new Date();

    const event = await Event.create({
        title: title.trim(),
        slug,
        subtitle: subtitle.trim(),
        description: description.trim(),
        eventType,
        format,
        startAt: start,
        endAt: end,
        timezone: timezone.trim(),

        venue: {
            name: venue?.name?.trim() || "",
            address: venue?.address?.trim() || "",
        },

        onlineMeeting: {
            provider: onlineMeeting?.provider || "",
            joiningUrl: onlineMeeting?.joiningUrl?.trim() || "",
            instructions: onlineMeeting?.instructions?.trim() || "",
        },

        audience,
        yearSetIds: selectedYearSetIds,

        registrationEnabled,
        capacity:
            capacity === undefined || capacity === null || capacity === ""
                ? null
                : Number(capacity),
        registrationDeadline: registrationDeadline
            ? new Date(registrationDeadline)
            : null,
        registrationNote: registrationNote.trim(),

        programme: validateProgramme(programme),
        programmeNote: programmeNote.trim(),

        status,
        author: user._id,
        authorRole,
        submittedAt: isSubmitting ? now : null,

        publicationStatus: isPublished ? "published" : "not_scheduled",
        publishedBy: isPublished ? user._id : null,
        publishedAt: isPublished ? now : null,
    });

    await createAuditLog({
        actor: user,
        action: isPublished
            ? "event_created_and_published"
            : isSubmitting
                ? "event_submitted"
                : "event_draft_created",
        resource: "event",
        resourceId: event._id,
        req,
        details: {
            title: event.title,
            eventType: event.eventType,
            format: event.format,
            audience: event.audience,
            yearSetIds: event.yearSetIds,
            status: event.status,
            publicationStatus: event.publicationStatus,
        },
    });

    return event;
};

// ======================================================
// UPDATE EVENT
// ======================================================


export const updateEvent = async (
    user,
    eventId,
    payload,
    req = null
) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }

    if (!mongoose.isValidObjectId(eventId)) {
        throw new Error("Invalid event ID.");
    }

    if (!payload || typeof payload !== "object") {
        throw new Error("Event details are required.");
    }

    const {
        canManageAllEvents,
        isRestrictedYearSetLeader,
    } = getEventPermissions(user);

    if (!canManageAllEvents && !isRestrictedYearSetLeader) {
        throw new Error("You do not have permission to edit events.");
    }

    const event = await Event.findById(eventId);

    if (!event) {
        throw new Error("Event not found.");
    }

    // Year Set Leader permissions
    if (isRestrictedYearSetLeader) {
        if (
            event.audience !== "class_set" ||
            event.yearSetIds?.length !== 1 ||
            event.yearSetIds[0].toString() !==
                user.yearSetId?.toString()
        ) {
            throw new Error(
                "You can only edit events belonging to your assigned Class Set."
            );
        }

        const yearSet = await YearSet.findOne({
            _id: event.yearSetIds[0],
            leaders: user._id,
        }).select("_id");

        if (!yearSet) {
            throw new Error(
                "You are not an authorised leader of this Class Set."
            );
        }

        if (
            ![
                "draft",
                "pending_pro_review",
                "rejected",
                "published",
            ].includes(event.status)
        ) {
            throw new Error(
                "This event cannot be edited at its current stage."
            );
        }
    }

    const {
        title,
        subtitle,
        description,
        eventType,
        format,
        startAt,
        endAt,
        timezone,
        venue,
        onlineMeeting,
        audience,
        yearSetIds,
        registrationEnabled,
        capacity,
        registrationDeadline,
        registrationNote,
        programme,
        programmeNote,
        action = "save_draft",
    } = payload;

    if (!["save_draft", "submit"].includes(action)) {
        throw new Error("Invalid event action.");
    }

    const updatedAudience = audience ?? event.audience;

    const validAudiences = [
        "everyone",
        "verified_members",
        "class_set",
        "executive_only",
    ];

    if (!validAudiences.includes(updatedAudience)) {
        throw new Error("Invalid event audience.");
    }

    if (
        isRestrictedYearSetLeader &&
        updatedAudience !== "class_set"
    ) {
        throw new Error(
            "Year Set Leaders can only manage events for their assigned Class Set."
        );
    }

    // Validate Class Set selection
    let updatedYearSetIds = [];

    if (updatedAudience === "class_set") {
        const selectedIds =
            yearSetIds !== undefined
                ? yearSetIds
                : event.yearSetIds.map(String);

        updatedYearSetIds = await validateEventYearSets(
            selectedIds,
            user,
            isRestrictedYearSetLeader
        );
    } else if (
        yearSetIds !== undefined &&
        (!Array.isArray(yearSetIds) || yearSetIds.length > 0)
    ) {
        throw new Error(
            "Class Sets can only be selected for Class Set events."
        );
    }

    // Update title and slug
    if (title !== undefined) {
        if (typeof title !== "string" || !title.trim()) {
            throw new Error("Event title is required.");
        }

        if (title.trim().length > 200) {
            throw new Error("Event title cannot exceed 200 characters.");
        }

        if (title.trim() !== event.title) {
            event.slug = await createUniqueSlug(title, event._id);
        }

        event.title = title.trim();
    }

    if (subtitle !== undefined) {
        if (
            typeof subtitle !== "string" ||
            subtitle.trim().length > 500
        ) {
            throw new Error("Event subtitle cannot exceed 500 characters.");
        }

        event.subtitle = subtitle.trim();
    }

    if (description !== undefined) {
        if (typeof description !== "string" || !description.trim()) {
            throw new Error("Event description is required.");
        }

        event.description = description.trim();
    }

    const validEventTypes = [
        "general_meeting",
        "executive_meeting",
        "quarterly_meeting",
        "agm",
        "webinar",
        "reunion",
        "social_gathering",
        "briefing",
        "other",
    ];

    if (eventType !== undefined) {
        if (!validEventTypes.includes(eventType)) {
            throw new Error("Invalid event type.");
        }

        event.eventType = eventType;
    }

    if (format !== undefined) {
        event.format = format;
    }

    if (startAt !== undefined) {
        const start = new Date(startAt);

        if (Number.isNaN(start.getTime())) {
            throw new Error("Invalid event start date.");
        }

        event.startAt = start;
    }

    if (endAt !== undefined) {
        const end = new Date(endAt);

        if (Number.isNaN(end.getTime())) {
            throw new Error("Invalid event end date.");
        }

        event.endAt = end;
    }

    validateEventDates(event.startAt, event.endAt);

    if (timezone !== undefined) {
        if (typeof timezone !== "string" || !timezone.trim()) {
            throw new Error("A valid event timezone is required.");
        }

        event.timezone = timezone.trim();
    }

    if (venue !== undefined) {
        event.venue = {
            name: venue?.name?.trim() || "",
            address: venue?.address?.trim() || "",
        };
    }

    if (onlineMeeting !== undefined) {
        event.onlineMeeting = {
            provider: onlineMeeting?.provider || "",
            joiningUrl: onlineMeeting?.joiningUrl?.trim() || "",
            instructions: onlineMeeting?.instructions?.trim() || "",
        };
    }

    validateEventLocation(
        event.format,
        event.venue,
        event.onlineMeeting
    );

    event.audience = updatedAudience;
    event.yearSetIds = updatedYearSetIds;

    if (registrationEnabled !== undefined) {
        if (typeof registrationEnabled !== "boolean") {
            throw new Error("Invalid registration setting.");
        }

        event.registrationEnabled = registrationEnabled;
    }

    if (capacity !== undefined) {
        if (
            capacity !== null &&
            capacity !== "" &&
            (!Number.isInteger(Number(capacity)) || Number(capacity) < 1)
        ) {
            throw new Error("Event capacity must be a positive whole number.");
        }

        event.capacity =
            capacity === null || capacity === ""
                ? null
                : Number(capacity);
    }

    if (registrationDeadline !== undefined) {
        if (registrationDeadline === null || registrationDeadline === "") {
            event.registrationDeadline = null;
        } else {
            const deadline = new Date(registrationDeadline);

            if (Number.isNaN(deadline.getTime())) {
                throw new Error("Invalid registration deadline.");
            }

            event.registrationDeadline = deadline;
        }
    }

    if (registrationNote !== undefined) {
        event.registrationNote = registrationNote.trim();
    }

    if (programme !== undefined) {
        event.programme = validateProgramme(programme);
    }

    if (programmeNote !== undefined) {
        event.programmeNote = programmeNote.trim();
    }

    // Handle submission or draft saving
    const now = new Date();

    if (action === "submit") {
        event.submittedAt = now;

        event.status = getSubmissionStatus(
            isRestrictedYearSetLeader
        );

        clearReviewMetadata(event);

        if (isRestrictedYearSetLeader) {
            clearPublicationMetadata(event);
        } else {
            event.publicationStatus = "published";
            event.publishedBy = user._id;
            event.publishedAt = now;
        }
    } else if (isRestrictedYearSetLeader) {
        event.status = "draft";
        clearReviewMetadata(event);
        clearPublicationMetadata(event);
    } else if (event.status !== "published") {
        // Do not accidentally unpublish an existing published event.
        event.status = "draft";
        clearPublicationMetadata(event);
    }

    await event.save();

    await createAuditLog({
        actor: user,
        action:
            action === "submit"
                ? isRestrictedYearSetLeader
                    ? "event_updated_and_submitted"
                    : "event_updated_and_published"
                : "event_updated",
        resource: "event",
        resourceId: event._id,
        req,
        details: {
            title: event.title,
            eventType: event.eventType,
            format: event.format,
            audience: event.audience,
            yearSetIds: event.yearSetIds,
            status: event.status,
            publicationStatus: event.publicationStatus,
        },
    });

    return event;
};
