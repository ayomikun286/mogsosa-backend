
import express from "express";

import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  registerForEventController,
  cancelEventRegistrationController,
  getMyEventRegistrationController,
  getEventRegistrationsController,
  markEventAttendanceController,
} from "../../controllers/Event/eventController.js";





import {
  createEventController,
  updateEventController,
  approveEventController,
  rejectEventController,
  cancelEventController,
  getPublicEventsController,
  getPublicEventBySlugController,
  getMemberEventsController,
  getMemberEventBySlugController,
} from "../../controllers/Event/eventController.js";


import {
  uploadEventResourceController,
  addEventResourceLinkController,
  updateEventResourceController,
  replaceEventResourceFileController,
  replaceEventResourceLinkController,
  approveEventResourceController,
  rejectEventResourceController,
  deleteEventResourceController,
} from "../../controllers/Event/eventResource.controller.js";

import upload from "../../middleware/uploadMiddleware.js";



import {
  getManageableEventsController,
  getManagedEventByIdController,
} from "../../controllers/Event/eventQueryController.js";

const router = express.Router();

/* -------------------------------------------------------
   PUBLIC WEBSITE EVENTS
   Only published events with audience: everyone
------------------------------------------------------- */

router.get(
  "/public",
  getPublicEventsController
);

router.get(
  "/public/:slug",
  getPublicEventBySlugController
);

/* -------------------------------------------------------
   MEMBERS' PORTAL EVENTS
   Access is further checked by eventAccess.service.js
------------------------------------------------------- */

router.get(
  "/member",
  memberAuth,
  getMemberEventsController
);

router.get(
  "/member/:slug",
  memberAuth,
  getMemberEventBySlugController
);

/* -------------------------------------------------------
   GET MANAGEABLE EVENTS
   Shared page: PRO, Executive or Year Set Leader
------------------------------------------------------- */

router.get(
  "/manage",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  getManageableEventsController
);

/* -------------------------------------------------------
   GET MANAGED EVENT DETAILS
------------------------------------------------------- */

router.get(
  "/manage/:eventId",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  getManagedEventByIdController
);

/* -------------------------------------------------------
   CREATE EVENT / SAVE AS DRAFT
------------------------------------------------------- */

router.post(
  "/",
  memberAuth,
  authorizeRoles("pro", "yearSetLeader", "executive"),
  createEventController
);

/* -------------------------------------------------------
   UPDATE EVENT
------------------------------------------------------- */

router.put(
  "/:eventId",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  updateEventController
);

/* -------------------------------------------------------
   APPROVE AND PUBLISH EVENT
------------------------------------------------------- */

router.patch(
  "/:eventId/approve",
  memberAuth,
  authorizeRoles("pro", "executive"),
  approveEventController
);

/* -------------------------------------------------------
   REJECT EVENT
------------------------------------------------------- */

router.patch(
  "/:eventId/reject",
  memberAuth,
  authorizeRoles("pro", "executive"),
  rejectEventController
);

/* -------------------------------------------------------
   CANCEL PUBLISHED EVENT
------------------------------------------------------- */

router.patch(
  "/:eventId/cancel",
  memberAuth,
  authorizeRoles("pro", "executive"),
  cancelEventController
);




/* -------------------------------------------------------
   EVENT REGISTRATION
------------------------------------------------------- */

// Register for an event
router.post(
  "/:eventId/register",
  memberAuth,
  registerForEventController
);

// Cancel own registration
router.patch(
  "/:eventId/register/cancel",
  memberAuth,
  cancelEventRegistrationController
);

// Get own registration
router.get(
  "/:eventId/my-registration",
  memberAuth,
  getMyEventRegistrationController
);

/* -------------------------------------------------------
   EVENT ATTENDANCE MANAGEMENT
   PRO, Executive and assigned Year Set Leaders
------------------------------------------------------- */

// Get event registrations
router.get(
  "/:eventId/registrations",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  getEventRegistrationsController
);

// Mark attendance
router.patch(
  "/:eventId/registrations/:registrationId/attendance",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  markEventAttendanceController
);



/* -------------------------------------------------------
   EVENT RESOURCES
   PRO, Executive and assigned Year Set Leaders
------------------------------------------------------- */

// Upload resource file
router.post(
  "/:eventId/resources",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  upload.single("file"),
  uploadEventResourceController
);

// Add external resource link
router.post(
  "/:eventId/resources/link",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  addEventResourceLinkController
);

// Update resource details
router.patch(
  "/:eventId/resources/:resourceId",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  updateEventResourceController
);

// Replace resource file
router.put(
  "/:eventId/resources/:resourceId/file",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  upload.single("file"),
  replaceEventResourceFileController
);

// Replace external resource link
router.put(
  "/:eventId/resources/:resourceId/link",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  replaceEventResourceLinkController
);

// Approve resource
router.patch(
  "/:eventId/resources/:resourceId/approve",
  memberAuth,
  authorizeRoles("pro", "executive"),
  approveEventResourceController
);

// Reject resource
router.patch(
  "/:eventId/resources/:resourceId/reject",
  memberAuth,
  authorizeRoles("pro", "executive"),
  rejectEventResourceController
);

// Delete resource
router.delete(
  "/:eventId/resources/:resourceId",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  deleteEventResourceController
);


export default router;
