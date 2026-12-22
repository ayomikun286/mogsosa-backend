
import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import { getAuditLogsController } from "../../controllers/Admin/auditLogController.js";

const router = express.Router();

router.use(memberAuth, authorizeRoles("admin", "executive"));
router.get("/", memberAuth, getAuditLogsController);

export default router;
