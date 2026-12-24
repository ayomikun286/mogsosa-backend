
import mongoose from "mongoose";

import Event from "../../models/Event/Event.js";
import EventRegistration from "../../models/Event/EventRegistration.js";
import YearSet from "../../models/YearSet/yearSet.js";

import { createAuditLog } from "../auditLog.service.js";
import { getMemberEventQuery } from "./eventAccess.service.js";

const getRoles = (user) => Array.isArray(user?.roles) ? user.roles : [];

const getAccessLevel = (user) => {
    const roles = getRoles(user);

    return {
        isPro: roles.includes("pro"),
        isExecutive: roles.includes("executive"),
        isYearSetLeader: roles.includes("yearSetLeader"),
    };
};

const validateUser = (user) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }
};

const validateObjectId = (id, message = "Invalid ID.") => {
    if (!mongoose.isValidObjectId(id)) {
        throw new Error(message);
    }
};

const isVerifiedMember = (user) =>
    user?.status === "active" && user?.emailVerified === true;








const findPublishedEvent = async (eventId, session = null) => {
    const query = Event.findOne({
        _id: eventId,
        status: "published",
        publicationStatus: "published",
    });

    if (session) query.session(session);

    const event = await query;

    if (!event) {
        throw new Error("Published event not found.");
    }

    return event;
};





// Validate event management permissions.
const findEventForRegistrationManagement = async (
    user,
    eventId
) => {
    validateUser(user);
    validateObjectId(eventId, "Invalid event ID.");

    const { isPro, isExecutive, isYearSetLeader } =
        getAccessLevel(user);

    if (!isPro && !isExecutive && !isYearSetLeader) {
        throw new Error(
            "You are not authorised to manage event registrations."
        );
    }

    const event = await findPublishedEvent(eventId);

    // PRO and Executive can manage all published events.
    if (isPro || isExecutive) {
        return event;
    }

    // Year Set Leaders are restricted to their assigned Class Set.
    if (!user.yearSetId) {
        throw new Error(
            "Your assigned Class Set could not be found."
        );
    }

    if (event.audience !== "class_set") {
        throw new Error(
            "Year Set Leaders can only manage their own Class Set events."
        );
    }

    const yearSet = await YearSet.findOne({
        _id: user.yearSetId,
        leaders: user._id,
    }).select("_id");

    if (!yearSet) {
        throw new Error(
            "You are not listed as a leader of your assigned Class Set."
        );
    }

    const managesEvent = event.yearSetIds.some(
        (id) => id.toString() === user.yearSetId.toString()
    );

    if (!managesEvent) {
        throw new Error(
            "You cannot manage registrations for this event."
        );
    }

    return event;
};




// Register a verified member for an event.
export const registerForEvent = async (
    user,
    eventId,
    req = null
) => {
    validateUser(user);
    validateObjectId(eventId, "Invalid event ID.");

    if (!isVerifiedMember(user)) {
        throw new Error(
            "Only active, verified members can register for events."
        );
    }

    const session = await mongoose.startSession();

    let registration;
    let eventTitle;

    try {
        await session.withTransaction(async () => {
            const eventQuery = Event.findOne({
                _id: eventId,
                ...getMemberEventQuery(user),
            }).session(session);

            const event = await eventQuery;

            if (!event) {
                throw new Error(
                    "Event not found or you do not have access to it."
                );
            }

            eventTitle = event.title;

            if (!event.registrationEnabled) {
                throw new Error(
                    "Registration is currently closed for this event."
                );
            }

            const now = new Date();

            if (
                event.registrationDeadline &&
                now > new Date(event.registrationDeadline)
            ) {
                throw new Error(
                    "The registration deadline for this event has passed."
                );
            }

            if (new Date(event.endAt) < now) {
                throw new Error(
                    "You cannot register for an event that has ended."
                );
            }

            // Write to the event document inside the transaction.
            // This serialises concurrent registration attempts for this event.
            await Event.updateOne(
                { _id: event._id },
                { $set: { updatedAt: now } },
                { session }
            );

            let existingRegistration =
                await EventRegistration.findOne({
                    event: event._id,
                    member: user._id,
                }).session(session);

            if (existingRegistration?.status === "registered") {
                throw new Error(
                    "You are already registered for this event."
                );
            }

            // Count active registrations only.
            if (event.capacity !== null && event.capacity !== undefined) {
                const registeredCount =
                    await EventRegistration.countDocuments({
                        event: event._id,
                        status: "registered",
                    }).session(session);

                if (registeredCount >= event.capacity) {
                    throw new Error(
                        "This event has reached its registration capacity."
                    );
                }
            }

            if (existingRegistration) {
                // Reactivate the previous registration.
                existingRegistration.status = "registered";
                existingRegistration.attendanceStatus = "pending";
                existingRegistration.registeredAt = now;
                existingRegistration.cancelledAt = null;
                existingRegistration.attendanceMarkedBy = null;
                existingRegistration.attendanceMarkedAt = null;
                existingRegistration.attendanceNote = "";

                await existingRegistration.save({ session });

                registration = existingRegistration;
            } else {
                const [createdRegistration] =
                    await EventRegistration.create(
                        [
                            {
                                event: event._id,
                                member: user._id,
                                status: "registered",
                                attendanceStatus: "pending",
                                registeredAt: now,
                            },
                        ],
                        { session }
                    );

                registration = createdRegistration;
            }
        });
    } finally {
        await session.endSession();
    }

    await createAuditLog({
        actor: user._id,
        action: "EVENT_REGISTRATION_CREATED",
        resource: "Event",
        resourceId: eventId,
        req,
        details: {
            eventTitle,
            registrationId: registration._id,
        },
    });

    return registration;
};





// Cancel the authenticated member's own registration.
export const cancelEventRegistration = async (
    user,
    eventId,
    req = null
) => {
    validateUser(user);
    validateObjectId(eventId, "Invalid event ID.");

    if (!isVerifiedMember(user)) {
        throw new Error(
            "Only active, verified members can cancel registrations."
        );
    }

    const event = await Event.findOne({
        _id: eventId,
        ...getMemberEventQuery(user),
    });

    if (!event) {
        throw new Error(
            "Event not found or you do not have access to it."
        );
    }

    const registration = await EventRegistration.findOne({
        event: eventId,
        member: user._id,
        status: "registered",
    });

    if (!registration) {
        throw new Error(
            "You do not have an active registration for this event."
        );
    }

    if (new Date(event.endAt) < new Date()) {
        throw new Error(
            "You cannot cancel registration after the event has ended."
        );
    }

    registration.status = "cancelled";
    registration.cancelledAt = new Date();

    await registration.save();

    await createAuditLog({
        actor: user._id,
        action: "EVENT_REGISTRATION_CANCELLED",
        resource: "Event",
        resourceId: eventId,
        req,
        details: {
            eventTitle: event.title,
            registrationId: registration._id,
        },
    });

    return registration;
};




// Retrieve the authenticated member's registration for an event.
export const getMyEventRegistration = async (
    user,
    eventId
) => {
    validateUser(user);
    validateObjectId(eventId, "Invalid event ID.");

    if (!isVerifiedMember(user)) {
        throw new Error(
            "Only active, verified members can view event registrations."
        );
    }

    const event = await Event.findOne({
        _id: eventId,
        ...getMemberEventQuery(user),
    }).select("_id");

    if (!event) {
        throw new Error(
            "Event not found or you do not have access to it."
        );
    }

    return EventRegistration.findOne({
        event: eventId,
        member: user._id,
    });
};



// Retrieve registrations for an event.
export const getEventRegistrations = async (
    user,
    eventId,
    filters = {}
) => {
    const event = await findEventForRegistrationManagement(
        user,
        eventId
    );

    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(
        100,
        Math.max(1, Number(filters.limit) || 20)
    );

    const query = {
        event: event._id,
    };

    if (
        ["registered", "cancelled"].includes(filters.status)
    ) {
        query.status = filters.status;
    }

    if (
        ["pending", "attended", "no_show"].includes(
            filters.attendanceStatus
        )
    ) {
        query.attendanceStatus = filters.attendanceStatus;
    }

    const [registrations, total] = await Promise.all([
        EventRegistration.find(query)
            .populate({
                path: "member",
                select: "firstName lastName otherNames alumniId email yearSetId",
            })
            .populate({
                path: "attendanceMarkedBy",
                select: "firstName lastName",
            })
            .sort({ registeredAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit),

        EventRegistration.countDocuments(query),
    ]);

    return {
        event: {
            _id: event._id,
            title: event.title,
            capacity: event.capacity,
        },
        registrations,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
    };
};

// Mark an attendee as attended or no-show.
export const markEventAttendance = async (
    user,
    eventId,
    registrationId,
    attendanceStatus,
    attendanceNote = "",
    req = null
) => {
    const event = await findEventForRegistrationManagement(
        user,
        eventId
    );

    validateObjectId(
        registrationId,
        "Invalid registration ID."
    );

    if (!["attended", "no_show"].includes(attendanceStatus)) {
        throw new Error(
            "Attendance status must be attended or no_show."
        );
    }

    if (
        typeof attendanceNote !== "string" ||
        attendanceNote.trim().length > 500
    ) {
        throw new Error(
            "Attendance note cannot exceed 500 characters."
        );
    }

    const registration = await EventRegistration.findOne({
        _id: registrationId,
        event: event._id,
        status: "registered",
    });

    if (!registration) {
        throw new Error(
            "Active event registration not found."
        );
    }

    registration.attendanceStatus = attendanceStatus;
    registration.attendanceMarkedBy = user._id;
    registration.attendanceMarkedAt = new Date();
    registration.attendanceNote = attendanceNote.trim();

    await registration.save();

    await createAuditLog({
        actor: user._id,
        action: "EVENT_ATTENDANCE_MARKED",
        resource: "Event",
        resourceId: event._id,
        req,
        details: {
            registrationId: registration._id,
            memberId: registration.member,
            attendanceStatus,
        },
    });

    return registration;
};
