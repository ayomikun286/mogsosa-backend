
import express from "express";

import {
  createMediaController,
  getMediaController,
  getMediaByIdController,
  updateMediaController,
  approveMediaController,
  rejectMediaController,
  getVerifiedMediaController,
  deleteMediaController,
  getManageableMediaController,
} from "../controllers/Media/mediaController.js";


import memberAuth from "../middleware/memberAuth.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Public: verified records
router.get("/verified", getVerifiedMediaController);


router.get(
  "/manage",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  getManageableMediaController
);

// PRO, Executive and Year Set Leader: submit media
router.post(
  "/",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  upload.fields([
    { name: "images", maxCount: 10 },
    { name: "document", maxCount: 1 },
  ]),
  createMediaController
);

// PRO and Executive: view and manage submissions
router.get(
  "/",
  memberAuth,
  authorizeRoles("pro", "executive"),
  getMediaController
);

router.get(
  "/:mediaId",
  memberAuth,
  authorizeRoles("pro", "executive","yearSetLeader"),
  getMediaByIdController
);

// PRO and Executive: edit any media submission
router.patch(
  "/:mediaId",
  memberAuth,
  authorizeRoles("pro", "executive"),
  upload.fields([
    { name: "images", maxCount: 10 },
    { name: "document", maxCount: 1 },
  ]),
  updateMediaController
);

router.patch(
  "/:mediaId/approve",
  memberAuth,
  authorizeRoles("pro", "executive"),
  approveMediaController
);

router.patch(
  "/:mediaId/reject",
  memberAuth,
  authorizeRoles("pro", "executive"),
  rejectMediaController
);

router.delete(
  "/:mediaId",
  memberAuth,
  authorizeRoles("pro", "executive"),
  deleteMediaController
);

export default router;
