
import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import { updateProfile } from "../../controllers/Member/profileController.js";

const router = express.Router();

// Update authenticated member's profile
router.put("/profile", memberAuth, updateProfile);

export default router;
