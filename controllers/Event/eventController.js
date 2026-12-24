
import {
    createEvent,
    updateEvent,
} from "../../services/Event/eventService.js";

import {
    approveAndPublishEvent,
    rejectEvent,
    cancelEvent,
} from "../../services/Event/eventReviewService.js";

import {
    getPublicEvents,
    getPublicEventBySlug,
    getMemberEvents,
    getMemberEventBySlug,
} from "../../services/Event/eventDisplay.service.js";


import {
    registerForEvent,
    cancelEventRegistration,
    getMyEventRegistration,
    getEventRegistrations,
    markEventAttendance,
} from "../../services/Event/eventRegistration.service.js";



/* -------------------------------------------------------
   ERROR HANDLER
------------------------------------------------------- */
const handleControllerError = (res, error) => {
    console.error("Event Controller Error:", error.message);

    let statusCode = 400;

    if (
        error.message === "Authentication is required." ||
        error.message === "Authenticated user is required."
    ) {
        statusCode = 401;
    } else if (
        error.message.includes("not authorised") ||
        error.message.includes("not authorized") ||
        error.message.includes("Only active, verified members") ||
        error.message.includes("Year Set Leaders can only") ||
        error.message.includes("not listed as a leader") ||
        error.message.includes("assigned Class Set") ||
        error.message.includes("cannot manage registrations")
    ) {
        statusCode = 403;
    } else if (
        error.message.includes("not found") ||
        error.message.includes("not found or you do not have access")
    ) {
        statusCode = 404;
    }

    return res.status(statusCode).json({
        success: false,
        message: error.message || "Something went wrong.",
    });
};








/* -------------------------------------------------------
   CREATE EVENT
------------------------------------------------------- */

export const createEventController = async (req, res) => {
    try {
        const event = await createEvent(
            req.user,
            req.body,
            req
        );

        return res.status(201).json({
            success: true,
            message:
                event.status === "published"
                    ? "Event created and published successfully."
                    : "Event created successfully.",
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};






/* -------------------------------------------------------
   UPDATE EVENT
------------------------------------------------------- */

export const updateEventController = async (req, res) => {
    try {
        const event = await updateEvent(
            req.user,
            req.params.eventId,
            req.body,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event updated successfully.",
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};





/* -------------------------------------------------------
   APPROVE AND PUBLISH EVENT
------------------------------------------------------- */

export const approveEventController = async (req, res) => {
    try {
        const event = await approveAndPublishEvent(
            req.user,
            req.params.eventId,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event approved and published successfully.",
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};





/* -------------------------------------------------------
   REJECT EVENT
------------------------------------------------------- */

export const rejectEventController = async (req, res) => {
    try {
        const event = await rejectEvent(
            req.user,
            req.params.eventId,
            req.body.reviewNote,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event rejected successfully.",
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};






/* -------------------------------------------------------
   CANCEL PUBLISHED EVENT
------------------------------------------------------- */

export const cancelEventController = async (req, res) => {
    try {
        const event = await cancelEvent(
            req.user,
            req.params.eventId,
            req.body.cancellationReason,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event cancelled successfully.",
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};









/* -------------------------------------------------------
   PUBLIC EVENTS
------------------------------------------------------- */

export const getPublicEventsController = async (req, res) => {
    try {
        const result = await getPublicEvents(req.query);

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};

export const getPublicEventBySlugController = async (req, res) => {
    try {
        const event = await getPublicEventBySlug(req.params.slug);

        return res.status(200).json({
            success: true,
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};












/* -------------------------------------------------------
   MEMBERS' PORTAL EVENTS
------------------------------------------------------- */

export const getMemberEventsController = async (req, res) => {
    try {
        const result = await getMemberEvents(req.user, req.query);

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};

export const getMemberEventBySlugController = async (req, res) => {
    try {
        const event = await getMemberEventBySlug(
            req.user,
            req.params.slug
        );

        return res.status(200).json({
            success: true,
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};







/* -------------------------------------------------------
   EVENT REGISTRATION
------------------------------------------------------- */

// Register for an event
export const registerForEventController = async (req, res) => {
    try {
        const registration = await registerForEvent(
            req.user,
            req.params.eventId,
            req
        );

        return res.status(201).json({
            success: true,
            message: "You have successfully registered for this event.",
            registration,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


// Cancel own registration
export const cancelEventRegistrationController = async (
    req,
    res
) => {
    try {
        const registration = await cancelEventRegistration(
            req.user,
            req.params.eventId,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Your event registration has been cancelled.",
            registration,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


// Get own registration for an event
export const getMyEventRegistrationController = async (
    req,
    res
) => {
    try {
        const registration = await getMyEventRegistration(
            req.user,
            req.params.eventId
        );

        return res.status(200).json({
            success: true,
            registration,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


// Get all registrations for an event
export const getEventRegistrationsController = async (
    req,
    res
) => {
    try {
        const result = await getEventRegistrations(
            req.user,
            req.params.eventId,
            req.query
        );

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


// Mark attendee attendance
export const markEventAttendanceController = async (
    req,
    res
) => {
    try {
        const registration = await markEventAttendance(
            req.user,
            req.params.eventId,
            req.params.registrationId,
            req.body.attendanceStatus,
            req.body.attendanceNote || "",
            req
        );

        return res.status(200).json({
            success: true,
            message: "Attendance updated successfully.",
            registration,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};