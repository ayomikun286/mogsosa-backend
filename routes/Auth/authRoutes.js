
import express from "express";
import { signupLimiter, loginLimiter } from "../../middleware/rateLimiter.js";
import applicantAuth from "../../middleware/applicantAuth.js";
import {
  applicationStatusController,
} from "../../controllers/Auth/applicationStatusController.js";

import {
  getCurrentSessionController,
} from "../../controllers/Auth/sessionController.js";

import {
  registerController,
  verifyEmailController,
  resendVerificationController,
  changeEmailController
} from "../../controllers/Auth/registrationController.js";
import { loginController } from "../../controllers/Auth/loginController.js";
const router = express.Router();

// Register
router.post("/register", signupLimiter, registerController);

// Verify Email
router.post("/verify-email", verifyEmailController);

// Resend Verification Email
router.post("/resend-verification", signupLimiter, resendVerificationController);


// Change Email Address
router.post("/change-email", signupLimiter, changeEmailController);


router.post("/login", loginLimiter, loginController);

router.get(
  "/application-status",
  applicantAuth,
  applicationStatusController
);

router.get("/me", getCurrentSessionController);

export default router;
