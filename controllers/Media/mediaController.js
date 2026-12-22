
import mongoose from "mongoose";

import {
  createMedia,
  getMedia,
  getManageableMedia, // Add this
  getMediaById,
  updateMedia,
  approveMedia,
  rejectMedia,
  getVerifiedMedia,
  deleteMedia,
} from "../../services/media/mediaService.js";



import { createAuditLog } from "../../services/auditLog.service.js";
















export const getManageableMediaController = async (req, res) => {
  try {
    const userRoles = req.user.roles || [];

    const allowedRoles = ["pro", "executive", "yearSetLeader"];

    const userRole = allowedRoles.find((role) =>
      userRoles.includes(role)
    );

    if (!userRole) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access media submissions.",
      });
    }

    const result = await getManageableMedia({
      userId: req.user._id,
      role: userRole,
      search: req.query.search || "",
      status: req.query.status || "all",
      category: req.query.category || "all",
      page: req.query.page || 1,
      limit: req.query.limit || 20,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get manageable media error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve media submissions.",
    });
  }
};


// Create media submission
export const createMediaController = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      dateLabel,
      source,
      copyright,
    } = req.body;

    const images = req.files?.images || [];
    const document = req.files?.document?.[0] || null;

    if (!title || !category) {
      return res.status(400).json({
        success: false,
        message: "Title and category are required.",
      });
    }

    if (!images.length && !document) {
      return res.status(400).json({
        success: false,
        message: "Upload at least one image or document.",
      });
    }

    const media = await createMedia({
      title,
      description,
      category,
      dateLabel,
      source,
      copyright,
      images,
      document,
      uploadedBy: req.user._id,
    });

    await createAuditLog({
      actor: req.user._id,
      action: "media.created",
      resource: "media",
      resourceId: media._id,
      details: {
        title: media.title,
        category: media.category,
        imageCount: media.images.length,
        hasDocument: Boolean(media.document?.publicId),
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: "Media submitted successfully for review.",
      media,
    });
  } catch (error) {
    console.error("Create media error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create media submission.",
    });
  }
};








// Get media submissions
export const getMediaController = async (req, res) => {
  try {
    const result = await getMedia({
      search: req.query.search || "",
      status: req.query.status || "all",
      category: req.query.category || "all",
      page: req.query.page || 1,
      limit: req.query.limit || 20,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get media error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve media submissions.",
    });
  }
};







// Get one media submission
export const getMediaByIdController = async (req, res) => {
  try {
    const { mediaId } = req.params;

    if (!mongoose.isValidObjectId(mediaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid media ID.",
      });
    }

    const media = await getMediaById(mediaId);

    if (!media) {
      return res.status(404).json({
        success: false,
        message: "Media submission not found.",
      });
    }

    return res.status(200).json({
      success: true,
      media,
    });
  } catch (error) {
    console.error("Get media by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve media submission.",
    });
  }
};






// Approve media
export const approveMediaController = async (req, res) => {
  try {
    const { mediaId } = req.params;

    if (!mongoose.isValidObjectId(mediaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid media ID.",
      });
    }

    const media = await approveMedia(mediaId, req.user._id);

    if (!media) {
      return res.status(404).json({
        success: false,
        message: "Media not found or has already been reviewed.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "media.approved",
      resource: "media",
      resourceId: media._id,
      details: {
        title: media.title,
        category: media.category,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Media approved successfully.",
      media,
    });
  } catch (error) {
    console.error("Approve media error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to approve media.",
    });
  }
};




// Update media
export const updateMediaController = async (req, res) => {
  try {
    const { mediaId } = req.params;

    if (!mongoose.isValidObjectId(mediaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid media ID.",
      });
    }

    const {
      title,
      description,
      category,
      dateLabel,
      source,
      copyright,
      badgeLabel,
      removeImageIds = "[]",
      removeDocument = "false",
    } = req.body;

    if (title !== undefined && !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Title cannot be empty.",
      });
    }

    if (
      category !== undefined &&
      ![
        "Photograph",
        "Document",
        "Historical record",
        "Milestone",
        "Other",
      ].includes(category)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid media category.",
      });
    }

    let parsedImageIds;

    try {
      parsedImageIds =
        typeof removeImageIds === "string"
          ? JSON.parse(removeImageIds)
          : removeImageIds;

      if (
        !Array.isArray(parsedImageIds) ||
        !parsedImageIds.every((id) => mongoose.isValidObjectId(id))
      ) {
        throw new Error("Invalid image IDs.");
      }
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid image removal data.",
      });
    }

    if (!["true", "false", true, false].includes(removeDocument)) {
      return res.status(400).json({
        success: false,
        message: "Invalid document removal value.",
      });
    }

    const updates = {
      title,
      description,
      category,
      dateLabel,
      source,
      copyright,
      badgeLabel,
    };

    // Remove undefined fields so existing values remain untouched.
    Object.keys(updates).forEach((key) => {
      if (updates[key] === undefined) {
        delete updates[key];
      }
    });

    const images = req.files?.images || [];
    const document = req.files?.document?.[0] || null;

    const media = await updateMedia({
      mediaId,
      updates,
      images,
      document,
      removeImageIds: parsedImageIds,
      removeDocument: removeDocument === true || removeDocument === "true",
    });

    if (!media) {
      return res.status(404).json({
        success: false,
        message: "Media submission not found.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "media.updated",
      resource: "media",
      resourceId: media._id,
      details: {
        title: media.title,
        category: media.category,
        imageCount: media.images.length,
        hasDocument: Boolean(media.document?.publicId),
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Media updated successfully.",
      media,
    });
  } catch (error) {
    console.error("Update media error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to update media.",
    });
  }
};




// Reject media
export const rejectMediaController = async (req, res) => {
  try {
    const { mediaId } = req.params;
    const { rejectionReason } = req.body;

    if (!mongoose.isValidObjectId(mediaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid media ID.",
      });
    }

    if (!rejectionReason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required.",
      });
    }

    const media = await rejectMedia(
      mediaId,
      req.user._id,
      rejectionReason.trim()
    );

    if (!media) {
      return res.status(404).json({
        success: false,
        message: "Media not found or has already been reviewed.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "media.rejected",
      resource: "media",
      resourceId: media._id,
      details: {
        title: media.title,
        category: media.category,
        rejectionReason: media.rejectionReason,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Media rejected successfully.",
      media,
    });
  } catch (error) {
    console.error("Reject media error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject media.",
    });
  }
};





// Get public verified records
export const getVerifiedMediaController = async (req, res) => {
  try {
    const result = await getVerifiedMedia({
      page: req.query.page || 1,
      limit: req.query.limit || 12,
      category: req.query.category || "all",
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get verified media error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve verified records.",
    });
  }
};





// Delete media
export const deleteMediaController = async (req, res) => {
  try {
    const { mediaId } = req.params;

    if (!mongoose.isValidObjectId(mediaId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid media ID.",
      });
    }

    const media = await deleteMedia(mediaId);

    if (!media) {
      return res.status(404).json({
        success: false,
        message: "Media submission not found.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "media.deleted",
      resource: "media",
      resourceId: media._id,
      details: {
        title: media.title,
        category: media.category,
        imageCount: media.images?.length || 0,
        hadDocument: Boolean(media.document?.publicId),
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Media deleted successfully.",
    });
  } catch (error) {
    console.error("Delete media error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to delete media.",
    });
  }
};
