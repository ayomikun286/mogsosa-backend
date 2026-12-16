import express from "express";

import adminMemberRoutes from "./adminMemberRoutes.js";
import adminApprovalRoutes from "./adminApprovalRoutes.js";

const router = express.Router();

router.use("/members", adminMemberRoutes);
router.use("/members", adminApprovalRoutes);

export default router;