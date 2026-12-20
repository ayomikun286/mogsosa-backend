import express from "express";
import memberAuth from "../../middleware/memberAuth.js";

import {
  createSocialMediaLinkController,
  updateSocialMediaLinkController,
  approveSocialMediaLinkController,
  rejectSocialMediaLinkController,
    getPublicSocialMediaLinksController,
   getManagedSocialMediaLinksController
} from "../../controllers/SocialMedia/socialMediaLinkController.js";

const router = express.Router();




router.get(
  "/",
  getPublicSocialMediaLinksController
);


// Get managed social media links
router.get(
  "/manage",
  memberAuth,
  getManagedSocialMediaLinksController
);


// Create a social media link
router.post(
  "/",
  memberAuth,
  createSocialMediaLinkController
);



// Edit an existing link
router.patch(
  "/:linkId",
  memberAuth,
  updateSocialMediaLinkController
);

// Approve a link or proposed changes
router.patch(
  "/:linkId/approve",
  memberAuth,
  approveSocialMediaLinkController
);

// Reject a link or proposed changes
router.patch(
  "/:linkId/reject",
  memberAuth,
  rejectSocialMediaLinkController
);


export default router;