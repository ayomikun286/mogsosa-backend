import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  getAllMembersController,
} from "../../controllers/Admin/adminMemberController.js";

const router = express.Router();

router.get(
  "/",
  memberAuth,
  authorizeRoles("admin", "superAdmin"),
  getAllMembersController
);

export default router;