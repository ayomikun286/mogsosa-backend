
import mongoose from "mongoose";

import {
  createHeritage,
  getHeritage,
  getManageableHeritage,
  getHeritageById,
  updateHeritage,
  approveHeritage,
  rejectHeritage,
  getPublishedHeritage,
  deleteHeritage,
} from "../../services/heritage/heritageService.js";

import { createAuditLog } from "../../services/auditLog.service.js";

const HERITAGE_COLLECTIONS = [
  "class-photographs",
  "school-life",
  "sports-and-competitions",
  "documents",
  "teachers-and-staff",
  "memories",
];

const PRIVILEGED_ROLES = ["pro", "executive"];

const MANAGEMENT_ROLES = [
  ...PRIVILEGED_ROLES,
  "yearSetLeader",
];

const getUserRoles = (user) =>
  Array.isArray(user?.roles) ? user.roles : [];

const hasPrivilegedRole = (user) =>
  getUserRoles(user).some((role) =>
    PRIVILEGED_ROLES.includes(role)
  );

const hasManagementAccess = (user) =>
  getUserRoles(user).some((role) =>
    MANAGEMENT_ROLES.includes(role)
  );

const canManageAllHeritage = (user) =>
  hasPrivilegedRole(user);

const isValidHeritageId = (heritageId) =>
  mongoose.isValidObjectId(heritageId);

/**
 * Get manageable Heritage submissions.
 *
 * PRO and Executive: all submissions.
 * Year Set Leader: own submissions only.
 */
export const getManageableHeritageController = async (req, res) => {
  try {
    if (!hasManagementAccess(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access Heritage submissions.",
      });
    }

    const result = await getManageableHeritage({
      userId: req.user._id,
      role: getUserRoles(req.user),
      search: req.query.search || "",
      status: req.query.status || "all",
      collectionType: req.query.collectionType || "all",
      page: req.query.page || 1,
      limit: req.query.limit || 20,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get manageable Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve Heritage submissions.",
    });
  }
};

/**
 * Create Heritage submission.
 */
export const createHeritageController = async (req, res) => {
  try {
    if (!hasManagementAccess(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to submit Heritage records.",
      });
    }

    const {
      title,
      description,
      collectionType,
      dateLabel,
      source,
      copyright,
      badgeLabel,
    } = req.body;

    const images = req.files?.images || [];
    const document = req.files?.document?.[0] || null;

    if (!title?.trim() || !collectionType) {
      return res.status(400).json({
        success: false,
        message: "Title and collection are required.",
      });
    }

    if (!HERITAGE_COLLECTIONS.includes(collectionType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage collection.",
      });
    }

    if (!images.length && !document) {
      return res.status(400).json({
        success: false,
        message: "Upload at least one image or document.",
      });
    }

    const heritage = await createHeritage({
      title: title.trim(),
      description,
      collectionType,
      dateLabel,
      source,
      copyright,
      badgeLabel,
      images,
      document,
      uploadedBy: req.user._id,
    });

    await createAuditLog({
      actor: req.user._id,
      action: "heritage.created",
      resource: "heritage",
      resourceId: heritage._id,
      details: {
        title: heritage.title,
        collectionType: heritage.collectionType,
        imageCount: heritage.images.length,
        hasDocument: Boolean(heritage.document?.publicId),
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: "Heritage submitted successfully for review.",
      heritage,
    });
  } catch (error) {
    console.error("Create Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create Heritage submission.",
    });
  }
};

/**
 * Get Heritage submissions.
 * Intended for authorized management access.
 */
export const getHeritageController = async (req, res) => {
  try {
    if (!canManageAllHeritage(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access these submissions.",
      });
    }

    const result = await getHeritage({
      search: req.query.search || "",
      status: req.query.status || "all",
      collectionType: req.query.collectionType || "all",
      page: req.query.page || 1,
      limit: req.query.limit || 20,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve Heritage submissions.",
    });
  }
};

/**
 * Get one Heritage submission.
 *
 * Year Set Leader: own submissions only.
 * PRO and Executive: any submission.
 */
export const getHeritageByIdController = async (req, res) => {
  try {
    const { heritageId } = req.params;

    if (!isValidHeritageId(heritageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage ID.",
      });
    }

    if (!hasManagementAccess(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access Heritage submissions.",
      });
    }

    const heritage = await getHeritageById(heritageId);

    if (!heritage) {
      return res.status(404).json({
        success: false,
        message: "Heritage submission not found.",
      });
    }

    if (
      !canManageAllHeritage(req.user) &&
      getUserRoles(req.user).includes("yearSetLeader") &&
      heritage.uploadedBy?._id.toString() !== req.user._id.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only view your own Heritage submissions.",
      });
    }

    return res.status(200).json({
      success: true,
      heritage,
    });
  } catch (error) {
    console.error("Get Heritage by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve Heritage submission.",
    });
  }
};

/**
 * Approve Heritage submission.
 * PRO and Executive only.
 */
export const approveHeritageController = async (req, res) => {
  try {
    const { heritageId } = req.params;

    if (!isValidHeritageId(heritageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage ID.",
      });
    }

    if (!canManageAllHeritage(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to approve Heritage submissions.",
      });
    }

    const heritage = await approveHeritage(
      heritageId,
      req.user._id
    );

    if (!heritage) {
      return res.status(404).json({
        success: false,
        message: "Heritage not found or has already been reviewed.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "heritage.approved",
      resource: "heritage",
      resourceId: heritage._id,
      details: {
        title: heritage.title,
        collectionType: heritage.collectionType,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Heritage approved successfully.",
      heritage,
    });
  } catch (error) {
    console.error("Approve Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to approve Heritage.",
    });
  }
};

/**
 * Update Heritage submission.
 * PRO and Executive only.
 */
export const updateHeritageController = async (req, res) => {
  try {
    const { heritageId } = req.params;

    if (!isValidHeritageId(heritageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage ID.",
      });
    }

    if (!canManageAllHeritage(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to edit Heritage submissions.",
      });
    }

    const {
      title,
      description,
      collectionType,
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
      collectionType !== undefined &&
      !HERITAGE_COLLECTIONS.includes(collectionType)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage collection.",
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
        !parsedImageIds.every((id) =>
          mongoose.isValidObjectId(id)
        )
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
      collectionType,
      dateLabel,
      source,
      copyright,
      badgeLabel,
    };

    Object.keys(updates).forEach((key) => {
      if (updates[key] === undefined) {
        delete updates[key];
      }
    });

    const images = req.files?.images || [];
    const document = req.files?.document?.[0] || null;

    const heritage = await updateHeritage({
      heritageId,
      updates,
      images,
      document,
      removeImageIds: parsedImageIds,
      removeDocument:
        removeDocument === true || removeDocument === "true",
    });

    if (!heritage) {
      return res.status(404).json({
        success: false,
        message: "Heritage submission not found.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "heritage.updated",
      resource: "heritage",
      resourceId: heritage._id,
      details: {
        title: heritage.title,
        collectionType: heritage.collectionType,
        imageCount: heritage.images.length,
        hasDocument: Boolean(heritage.document?.publicId),
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Heritage updated successfully.",
      heritage,
    });
  } catch (error) {
    console.error("Update Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to update Heritage.",
    });
  }
};

/**
 * Reject Heritage submission.
 * PRO and Executive only.
 */
export const rejectHeritageController = async (req, res) => {
  try {
    const { heritageId } = req.params;
    const { rejectionReason } = req.body;

    if (!isValidHeritageId(heritageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage ID.",
      });
    }

    if (!canManageAllHeritage(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to reject Heritage submissions.",
      });
    }

    if (!rejectionReason?.trim()) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required.",
      });
    }

    const heritage = await rejectHeritage(
      heritageId,
      req.user._id,
      rejectionReason.trim()
    );

    if (!heritage) {
      return res.status(404).json({
        success: false,
        message: "Heritage not found or has already been reviewed.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "heritage.rejected",
      resource: "heritage",
      resourceId: heritage._id,
      details: {
        title: heritage.title,
        collectionType: heritage.collectionType,
        rejectionReason: heritage.rejectionReason,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Heritage rejected successfully.",
      heritage,
    });
  } catch (error) {
    console.error("Reject Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reject Heritage.",
    });
  }
};

/**
 * Get approved Heritage entries for the public page.
 */
export const getPublishedHeritageController = async (req, res) => {
  try {
    const result = await getPublishedHeritage({
      page: req.query.page || 1,
      limit: req.query.limit || 12,
      collectionType: req.query.collectionType || "all",
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get published Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve Heritage archive.",
    });
  }
};

/**
 * Delete Heritage submission.
 * PRO and Executive only.
 */
export const deleteHeritageController = async (req, res) => {
  try {
    const { heritageId } = req.params;

    if (!isValidHeritageId(heritageId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Heritage ID.",
      });
    }

    if (!canManageAllHeritage(req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete Heritage submissions.",
      });
    }

    const heritage = await deleteHeritage(heritageId);

    if (!heritage) {
      return res.status(404).json({
        success: false,
        message: "Heritage submission not found.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "heritage.deleted",
      resource: "heritage",
      resourceId: heritage._id,
      details: {
        title: heritage.title,
        collectionType: heritage.collectionType,
        imageCount: heritage.images?.length || 0,
        hadDocument: Boolean(heritage.document?.publicId),
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Heritage deleted successfully.",
    });
  } catch (error) {
    console.error("Delete Heritage error:", error);

    return res.status(500).json({
      success: false,
      message: error.message || "Unable to delete Heritage.",
    });
  }
};
