
import express from "express";

import {
  createHeritageController,
  getHeritageController,
  getHeritageByIdController,
  updateHeritageController,
  approveHeritageController,
  rejectHeritageController,
  getPublishedHeritageController,
  deleteHeritageController,
  getManageableHeritageController,
} from "../controllers/Heritage/heritageController.js";

import memberAuth from "../middleware/memberAuth.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Public: approved Heritage archive.
router.get("/published", getPublishedHeritageController);

// PRO, Executive and Year Set Leader: view manageable submissions.
router.get(
  "/manage",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  getManageableHeritageController
);

// PRO, Executive and Year Set Leader: submit Heritage.
router.post(
  "/",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  upload.fields([
    { name: "images", maxCount: 10 },
    { name: "document", maxCount: 1 },
  ]),
  createHeritageController
);

// PRO and Executive: view all submissions.
router.get(
  "/",
  memberAuth,
  authorizeRoles("pro", "executive"),
  getHeritageController
);

// PRO, Executive and Year Set Leader: view one submission.
router.get(
  "/:heritageId",
  memberAuth,
  authorizeRoles("pro", "executive", "yearSetLeader"),
  getHeritageByIdController
);

// PRO and Executive: edit submissions.
router.patch(
  "/:heritageId",
  memberAuth,
  authorizeRoles("pro", "executive"),
  upload.fields([
    { name: "images", maxCount: 10 },
    { name: "document", maxCount: 1 },
  ]),
  updateHeritageController
);

// PRO and Executive: approve submissions.
router.patch(
  "/:heritageId/approve",
  memberAuth,
  authorizeRoles("pro", "executive"),
  approveHeritageController
);

// PRO and Executive: reject submissions.
router.patch(
  "/:heritageId/reject",
  memberAuth,
  authorizeRoles("pro", "executive"),
  rejectHeritageController
);

// PRO and Executive: delete submissions.
router.delete(
  "/:heritageId",
  memberAuth,
  authorizeRoles("pro", "executive"),
  deleteHeritageController
);

export default router;
