import {
    uploadEventResource,
    addEventResourceLink,
    updateEventResource,
    replaceEventResourceFile,
    replaceEventResourceLink,
    approveEventResource,
    rejectEventResource,
    deleteEventResource,
} from "../../services/Event/eventResourceService.js";

/* -------------------------------------------------------
   ERROR HANDLER
------------------------------------------------------- */

const handleControllerError = (res, error) => {
    console.error("Event Resource Controller Error:", error.message);

    let statusCode = 400;

    if (error.message === "Authentication is required.") {
        statusCode = 401;
    } else if (
        error.message.toLowerCase().includes("not authorised") ||
        error.message.toLowerCase().includes("not authorized") ||
        error.message.toLowerCase().includes("only pro") ||
        error.message.toLowerCase().includes("only executive")
    ) {
        statusCode = 403;
    } else if (
        error.message === "Event not found." ||
        error.message === "Event resource not found."
    ) {
        statusCode = 404;
    }

    return res.status(statusCode).json({
        success: false,
        message: error.message || "Something went wrong.",
    });
};






/* -------------------------------------------------------
   UPLOAD EVENT RESOURCE FILE
------------------------------------------------------- */

export const uploadEventResourceController = async (req, res) => {
    try {
        const result = await uploadEventResource(
            req.user,
            req.params.eventId,
            req.body,
            req.file,
            req
        );

        return res.status(201).json({
            success: true,
            message: "Event resource uploaded successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   ADD EXTERNAL RESOURCE LINK
------------------------------------------------------- */

export const addEventResourceLinkController = async (req, res) => {
    try {
        const result = await addEventResourceLink(
            req.user,
            req.params.eventId,
            req.body,
            req
        );

        return res.status(201).json({
            success: true,
            message: "Event resource link added successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   UPDATE RESOURCE DETAILS
------------------------------------------------------- */

export const updateEventResourceController = async (req, res) => {
    try {
        const result = await updateEventResource(
            req.user,
            req.params.eventId,
            req.params.resourceId,
            req.body,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event resource updated successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   REPLACE RESOURCE FILE
------------------------------------------------------- */

export const replaceEventResourceFileController = async (req, res) => {
    try {
        const result = await replaceEventResourceFile(
            req.user,
            req.params.eventId,
            req.params.resourceId,
            req.file,
            req.body,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event resource file replaced successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   REPLACE EXTERNAL RESOURCE LINK
------------------------------------------------------- */

export const replaceEventResourceLinkController = async (req, res) => {
    try {
        const result = await replaceEventResourceLink(
            req.user,
            req.params.eventId,
            req.params.resourceId,
            req.body,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event resource link replaced successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   APPROVE RESOURCE
------------------------------------------------------- */

export const approveEventResourceController = async (req, res) => {
    try {
        const result = await approveEventResource(
            req.user,
            req.params.eventId,
            req.params.resourceId,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event resource approved successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   REJECT RESOURCE
------------------------------------------------------- */

export const rejectEventResourceController = async (req, res) => {
    try {
        const result = await rejectEventResource(
            req.user,
            req.params.eventId,
            req.params.resourceId,
            req.body.reviewNote,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event resource rejected successfully.",
            ...result,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};


/* -------------------------------------------------------
   DELETE RESOURCE
------------------------------------------------------- */

export const deleteEventResourceController = async (req, res) => {
    try {
        const event = await deleteEventResource(
            req.user,
            req.params.eventId,
            req.params.resourceId,
            req
        );

        return res.status(200).json({
            success: true,
            message: "Event resource deleted successfully.",
            event,
        });
    } catch (error) {
        return handleControllerError(res, error);
    }
};
