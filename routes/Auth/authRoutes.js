
import express from "express";
import { signupLimiter, loginLimiter } from "../../middleware/rateLimiter.js";
import applicantAuth from "../../middleware/applicantAuth.js";
import {
  applicationStatusController,
} from "../../controllers/Auth/applicationStatusController.js";
import { forgotPasswordController } from "../../controllers/Auth/forgotPasswordController.js";
import {
  getCurrentSessionController,
} from "../../controllers/Auth/sessionController.js";
import {
  upgradeApplicantSessionController,
} from "../../controllers/Auth/upgradeApplicantSessionController.js";


import {
  submitInformationResponseController,
} from "../../controllers/Auth/submitInformationResponseController.js";
import { resetPasswordController } from "../../controllers/Auth/resetPasswordController.js";
import {
  registerController,
  verifyEmailController,
  resendVerificationController,
  changeEmailController
} from "../../controllers/Auth/registrationController.js";

import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";


import { changePasswordController } from "../../controllers/Auth/changePasswordController.js";
import { loginController, logoutController } from "../../controllers/Auth/loginController.js";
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
router.post("/logout", logoutController);

// Forgot Password
router.post("/forgot-password", forgotPasswordController);
router.post("/reset-password", resetPasswordController);
router.post("/change-password", memberAuth, changePasswordController);


router.get(
  "/application-status",
  applicantAuth,
  applicationStatusController
);

router.post(
  "/upgrade-applicant-session",
  applicantAuth,
  upgradeApplicantSessionController
);

router.patch(
  "/submit-information-response",
  applicantAuth,
  submitInformationResponseController
);

router.get("/me", getCurrentSessionController);




export default router;
