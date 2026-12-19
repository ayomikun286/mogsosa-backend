
import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  getAdminOverviewController,
} from "../../controllers/Admin/adminOverviewController.js";

const router = express.Router();

router.use(
  memberAuth,
  authorizeRoles("admin", "executive", "yearSetLeader", "pro")
);

router.get("/", getAdminOverviewController);

export default router;
