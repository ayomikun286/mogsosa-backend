
import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  searchRoleMembersController,
  assignRoleController,
  revokeRoleController,
} from "../../controllers/Admin/adminRoleController.js";

const router = express.Router();

router.use(memberAuth, authorizeRoles("admin"));

router.get("/members", searchRoleMembersController);
router.patch("/:userId/assign", assignRoleController);
router.patch("/:userId/revoke", revokeRoleController);

export default router;
