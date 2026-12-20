
import express from "express";

import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
    createAnnouncementController,
    updateAnnouncementController,
} from "../../controllers/announcement/announcementController.js";


import {
    approveAnnouncementController,
    requestAnnouncementChangesController,
    rejectAnnouncementController,
    publishAnnouncementController,
    moveAnnouncementToDraftController
} from "../../controllers/announcement/announcementReviewController.js";

import {
    getPublicAnnouncements,
    getPublicAnnouncementBySlug
} from "../../controllers/announcement/announcementPublicController.js";
import {
    getProAnnouncementsController,
    getExecutivePendingAnnouncementsController,
    getYearSetLeaderAnnouncementsController
} from "../../controllers/announcement/announcementQueueController.js";

import {
    approveAnnouncementByExecutiveController,
    requestExecutiveAnnouncementChangesController,
    rejectAnnouncementByExecutiveController,
} from "../../controllers/announcement/announcementExecutiveReviewController.js";
const router = express.Router();

// Create announcement or save as draft
router.post(
    "/",
    memberAuth,
    authorizeRoles("pro", "yearSetLeader"),
    createAnnouncementController
);



// Public announcements
router.get(
    "/public",
    getPublicAnnouncements
);

router.get("/public/:slug", getPublicAnnouncementBySlug);

// Update announcement
router.put(
    "/:announcementId",
    memberAuth,
    authorizeRoles("pro", "yearSetLeader"),
    updateAnnouncementController
);

// PRO approves or forwards announcement
router.patch(
    "/:announcementId/approve",
    memberAuth,
    authorizeRoles("pro"),
    approveAnnouncementController
);

// PRO requests changes
router.patch(
    "/:announcementId/request-changes",
    memberAuth,
    authorizeRoles("pro"),
    requestAnnouncementChangesController
);

// PRO rejects announcement
router.patch(
    "/:announcementId/reject",
    memberAuth,
    authorizeRoles("pro"),
    rejectAnnouncementController
);






// Executive approves announcement
router.patch(
    "/:announcementId/executive/approve",
    memberAuth,
    authorizeRoles("executive"),
    approveAnnouncementByExecutiveController
);

// Executive requests changes
router.patch(
    "/:announcementId/executive/request-changes",
    memberAuth,
    authorizeRoles("executive"),
    requestExecutiveAnnouncementChangesController
);

// Executive rejects announcement
router.patch(
    "/:announcementId/executive/reject",
    memberAuth,
    authorizeRoles("executive"),
    rejectAnnouncementByExecutiveController
);


// PRO announcement management queue
router.get(
    "/pro",
    memberAuth,
    authorizeRoles("pro"),
    getProAnnouncementsController
);

// Executive announcements awaiting review
router.get(
    "/executive/pending",
    memberAuth,
    authorizeRoles("executive"),
    getExecutivePendingAnnouncementsController
);


// Year Set Leader announcement management queue
router.get(
    "/year-set-leader",
    memberAuth,
    authorizeRoles("yearSetLeader"),
    getYearSetLeaderAnnouncementsController
);

// PRO publishes an approved announcement
router.patch(
    "/:announcementId/publish",
    memberAuth,
    authorizeRoles("pro"),
    publishAnnouncementController
);

router.patch(
    "/:announcementId/draft",
    memberAuth,
    authorizeRoles("pro"),
    moveAnnouncementToDraftController
);

export default router;




// Method	Endpoint	Access


// POST	/api/announcements
// PUT	/api/announcements/:announcementId
// PATCH	/:announcementId/approve
// PATCH	/:announcementId/request-changes
// PATCH	/:announcementId/reject	