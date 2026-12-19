import express from "express";
import directoryRoutes from "./directoryRoutes.js";
import membersProfileEdit from "./membersProfileEdit.js";
import yearSetRoute from "./yearSetRoutes.js"
import announcementRoutes from "./announcementRoutes.js";
const router = express.Router();

router.use("/", membersProfileEdit);


router.use("/directory", directoryRoutes);

// /api/member/year-set
router.use("/yearSet", yearSetRoute)

router.use("/announcements", announcementRoutes)
export default router;