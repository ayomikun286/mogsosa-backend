import express from "express";
import memberAuth from "../../middleware/memberAuth.js";
import { updateProfile } from "../../controllers/Member/profileController.js";
import {
  resendMemberVerificationController,
} from "../../controllers/Member/verifyEmail.js";

const router = express.Router();

// Update authenticated member's profile
router.put("/profile", memberAuth, updateProfile);

// Resend authenticated member's email verification
router.post(
  "/resend-verification",
  memberAuth,
  resendMemberVerificationController
);

export default router;