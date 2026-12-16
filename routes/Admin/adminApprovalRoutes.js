
import express from "express";

import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  adminApproveMemberController,
  adminRequestMoreInformationController,
  adminRejectMemberController,
} from "../../controllers/Admin/adminApprovalController.js";

const router = express.Router();

// Approve application
router.patch(
  "/:memberId/approve",
  memberAuth,
  authorizeRoles("admin", "superAdmin"),
  adminApproveMemberController
);

// Request additional information
router.patch(
  "/:memberId/request-information",
  memberAuth,
  authorizeRoles("admin", "superAdmin"),
  adminRequestMoreInformationController
);

// Reject application
router.patch(
  "/:memberId/reject",
  memberAuth,
  authorizeRoles("admin", "superAdmin"),
  adminRejectMemberController
);

export default router;
