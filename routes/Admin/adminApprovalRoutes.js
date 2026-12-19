
import express from "express";

import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  adminApproveMemberController,
  adminRequestMoreInformationController,
  adminRejectMemberController,
  getVerificationApplicantsController,
} from "../../controllers/Admin/adminApprovalController.js";

const router = express.Router();



// api/admin/member



// Get verification applicants
router.get(
  "/verification",
  memberAuth,
  authorizeRoles("admin",  "executive", "yearSetLeader"),
  getVerificationApplicantsController
);



// Approve application
router.patch(
  "/:memberId/approve",
  memberAuth,
  authorizeRoles("admin", "executive", "yearSetLeader"),
  adminApproveMemberController
);

// Request additional information
router.patch(
  "/:memberId/request-information",
  memberAuth,
  authorizeRoles("admin", "executive", "yearSetLeader"),
  adminRequestMoreInformationController
);

// Reject application
router.patch(
  "/:memberId/reject",
  memberAuth,
  authorizeRoles("admin", "executive", "yearSetLeader"),
  adminRejectMemberController
);



export default router;
