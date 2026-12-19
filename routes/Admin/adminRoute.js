
import express from "express";
import adminOverviewRoutes from "./adminOverviewRoutes.js";
import adminMemberRoutes from "./adminMemberRoutes.js";
import adminApprovalRoutes from "./adminApprovalRoutes.js";
import adminYearSetRoutes from "./adminYearSetRoutes.js";
import adminRoleRoutes from "./adminRoleRoutes.js";

const router = express.Router();

router.use("/members", adminApprovalRoutes);
router.use("/overview", adminOverviewRoutes);
router.use("/members", adminMemberRoutes);
router.use("/year-sets", adminYearSetRoutes);
router.use("/roles", adminRoleRoutes);

export default router;
