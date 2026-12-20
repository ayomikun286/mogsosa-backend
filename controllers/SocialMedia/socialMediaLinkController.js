import {
  createSocialMediaLink,
  updateSocialMediaLink,
  approveSocialMediaLink,
  rejectSocialMediaLink,
  getManagedSocialMediaLinks,
} from "../../services/SocialMedia/socialMediaLinkService.js";
import SocialMediaLink from "../../models/SocialMediaLink.js";

// Create social media link
export const createSocialMediaLinkController = async (req, res) => {
  try {
    const result = await createSocialMediaLink({
      data: req.body,
      creatorId: req.user._id,
      req,
    });

    return res.status(201).json(result);
  } catch (error) {
    console.error("Create social media link error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to submit social media link.",
    });
  }
};

// Update social media link
export const updateSocialMediaLinkController = async (req, res) => {
  try {
    const result = await updateSocialMediaLink({
      linkId: req.params.linkId,
      updates: req.body,
      editorId: req.user._id,
      req,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Update social media link error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to update social media link.",
    });
  }
};

// Approve social media link or pending changes
export const approveSocialMediaLinkController = async (req, res) => {
  try {
    const result = await approveSocialMediaLink({
      linkId: req.params.linkId,
      reviewerId: req.user._id,
      req,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Approve social media link error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to approve social media link.",
    });
  }
};

// Reject social media link or pending changes
export const rejectSocialMediaLinkController = async (req, res) => {
  try {
    const result = await rejectSocialMediaLink({
      linkId: req.params.linkId,
      reviewerId: req.user._id,
      reason: req.body.reason,
      req,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Reject social media link error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to reject social media link.",
    });
  }
};




// Get public social media directory
export const getPublicSocialMediaLinksController = async (
  req,
  res
) => {
  try {
    const links = await SocialMediaLink.find({
      status: "approved",
    })
      .populate("yearSet", "name graduationYear")
      .select(
        "name structureType yearSet platform url description createdAt"
      )
      .sort({ structureType: 1, name: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: links.length,
      links,
    });
  } catch (error) {
    console.error("Get public social media links error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to load social media directory.",
    });
  }
};





 // Get managed social media links
export const getManagedSocialMediaLinksController = async (req, res) => {
  try {
    const result = await getManagedSocialMediaLinks(req.user._id);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Get managed social media links error:", error);

    return res.status(403).json({
      success: false,
      message: error.message || "Unable to fetch social media links.",
    });
  }
};
