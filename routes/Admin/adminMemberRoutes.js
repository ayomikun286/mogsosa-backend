
import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  getAllMembersController,
  getMemberDetailsController,
  suspendMemberController,
  reactivateMemberController,
  updateMemberController,
  exportMembersController
} from "../../controllers/Admin/adminMemberController.js";

const router = express.Router();

router.get(
  "/",
  memberAuth,
  authorizeRoles("admin", "executive","yearSetLeader"),
  getAllMembersController
);


router.get(
  "/export",
  memberAuth,
  authorizeRoles("admin", "executive"),
  exportMembersController
);


router.get(
  "/:memberId",
  memberAuth,
  authorizeRoles("admin", "executive"),
  getMemberDetailsController
);


router.patch(
  "/:memberId",
  memberAuth,
  authorizeRoles("admin", "executive"),
  updateMemberController
);

router.patch(
  "/:memberId/suspend",
  memberAuth,
  authorizeRoles("admin", "executive"),
  suspendMemberController
);

router.patch(
  "/:memberId/reactivate",
  memberAuth,
  authorizeRoles("admin", "executive"),
  reactivateMemberController
);



export default router;
