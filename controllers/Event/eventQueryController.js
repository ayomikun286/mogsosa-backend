
import {
  getManageableEvents,
  getManagedEventById,
} from "../../services/Event/eventQueryService.js";

/* -------------------------------------------------------
   ERROR HANDLER
------------------------------------------------------- */

const handleControllerError = (res, error) => {
  console.error("Event Query Controller Error:", error.message);

  let statusCode = 400;

  if (error.message === "Authentication is required.") {
    statusCode = 401;
  } else if (
    error.message.includes("not authorised") ||
    error.message.includes("not recognised") ||
    error.message.includes("not assigned")
  ) {
    statusCode = 403;
  } else if (
    error.message === "Event not found."
  ) {
    statusCode = 404;
  }

  return res.status(statusCode).json({
    success: false,
    message: error.message || "Something went wrong.",
  });
};

/* -------------------------------------------------------
   GET MANAGEABLE EVENTS
   PRO, EXECUTIVE OR YEAR SET LEADER
------------------------------------------------------- */

export const getManageableEventsController = async (
  req,
  res
) => {
  try {
    const { page, limit, status } = req.query;

    const result = await getManageableEvents(
      req.user,
      {
        page,
        limit,
        status,
      }
    );

    return res.status(200).json({
      success: true,
      message: "Events retrieved successfully.",
      ...result,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};





/* -------------------------------------------------------
   GET MANAGED EVENT DETAILS
   PRO, EXECUTIVE OR YEAR SET LEADER
------------------------------------------------------- */

export const getManagedEventByIdController = async (
  req,
  res
) => {
  try {
    const event = await getManagedEventById(
      req.user,
      req.params.eventId
    );

    return res.status(200).json({
      success: true,
      message: "Event retrieved successfully.",
      event,
    });
  } catch (error) {
    return handleControllerError(res, error);
  }
};
