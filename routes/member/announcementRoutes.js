import express from "express";
import memberAuth from "../../middleware/memberAuth.js";

import {
  getAllMemberAnnouncementsController,
  getClassSetAnnouncementsController,
} from "../../controllers/Member/memberAnnouncementController.js";

const router = express.Router();

// Member portal announcements

// /api/member/announcements

// All association announcements
router.get(
  "/",
  memberAuth,
  getAllMemberAnnouncementsController
);


// /api/member/announcements/class-set
// Logged-in member's own Class Set announcements
router.get(
  "/class-set",
  memberAuth,
  getClassSetAnnouncementsController
);


export default router