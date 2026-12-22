
import Media from "../../models/Media.js";
import {
  uploadToCloudinary,
  deleteFromCloudinary,
} from "../cloudinaryUploadService.js";
import { randomUUID } from "node:crypto";


const MEDIA_FOLDER = "mogsosa/media";

const createDocumentPublicId = (originalName = "document") => {
  const extension = originalName.includes(".")
    ? originalName.split(".").pop().toLowerCase()
    : "";

  return `document_${randomUUID()}${extension ? `.${extension}` : ""}`;
};

/**
 * Create one media submission with multiple images
 * and an optional document.
 */
export const createMedia = async ({
  title,
  description = "",
  category,
  dateLabel = "",
  source = "",
  copyright = "",
  badgeLabel = "",
  images = [],
  document = null,
  uploadedBy,
}) => {
  const uploadedFiles = [];

  try {
    // Upload all images to Cloudinary.
    const uploadedImages = await Promise.all(
      images.map(async (file) => {
        const result = await uploadToCloudinary(file.buffer, {
          folder: `${MEDIA_FOLDER}/images`,
          resourceType: "image",
        });

        uploadedFiles.push({
          publicId: result.public_id,
          resourceType: "image",
        });

        return {
          url: result.secure_url,
          publicId: result.public_id,
          format: result.format || "",
          size: result.bytes || 0,
        };
      })
    );

  
    // Upload optional document.
    let uploadedDocument = undefined;

    if (document) {
      const result = await uploadToCloudinary(document.buffer, {
        folder: `${MEDIA_FOLDER}/documents`,
        resourceType: "raw",
        publicId: createDocumentPublicId(document.originalname),
      });

      uploadedFiles.push({
        publicId: result.public_id,
        resourceType: "raw",
      });

      uploadedDocument = {
        url: result.secure_url,
        publicId: result.public_id,
        originalName: document.originalname,
        format:
          document.originalname.split(".").pop()?.toLowerCase() || "",
        size: result.bytes || 0,
      };
    }



    // Save one Media document for the entire submission.
    const media = await Media.create({
      title,
      description,
      category,
      dateLabel,
      source,
      copyright,
      badgeLabel,
      images: uploadedImages,
      document: uploadedDocument,
      uploadedBy,
      status: "pending",
    });

    return media;
  } catch (error) {
    // Clean up successfully uploaded Cloudinary files if saving fails.
    await Promise.allSettled(
      uploadedFiles.map((file) =>
        deleteFromCloudinary(file.publicId, file.resourceType)
      )
    );

    throw error;
  }
};

/**
 * Get media submissions with search and filters.
 */
export const getMedia = async ({
  search = "",
  status = "all",
  category = "all",
  page = 1,
  limit = 20,
} = {}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));

  const query = {};

  if (status !== "all") {
    query.status = status;
  }

  if (category !== "all") {
    query.category = category;
  }

  if (search.trim()) {
    query.$text = {
      $search: search.trim(),
    };
  }

  const skip = (currentPage - 1) * pageLimit;

  const [media, total] = await Promise.all([
    Media.find(query)
      .populate("uploadedBy", "firstName lastName alumniId")
      .populate("reviewedBy", "firstName lastName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),

    Media.countDocuments(query),
  ]);

  return {
    media,
    total,
    page: currentPage,
    limit: pageLimit,
    totalPages: Math.ceil(total / pageLimit),
  };
};

/**
 * Get one media submission.
 */
export const getMediaById = async (mediaId) => {
  return Media.findById(mediaId)
    .populate("uploadedBy", "firstName lastName alumniId")
    .populate("reviewedBy", "firstName lastName")
    .lean();
};

/**
 * Approve a media submission.
 */
export const approveMedia = async (mediaId, reviewerId) => {
  return Media.findOneAndUpdate(
    {
      _id: mediaId,
      status: "pending",
    },
    {
      $set: {
        status: "approved",
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
        rejectionReason: "",
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );
};



/**
 * Update an existing media submission.
 *
 * Existing images are retained unless their IDs are supplied
 * in removeImageIds. New images are appended.
 *
 * A new document replaces the existing document.
 */
export const updateMedia = async ({
  mediaId,
  updates = {},
  images = [],
  document = null,
  removeImageIds = [],
  removeDocument = false,
}) => {
  const uploadedFiles = [];

  try {
    const media = await Media.findById(mediaId);

    if (!media) {
      return null;
    }

    // Fields PRO and Executive can edit.
    const editableFields = [
      "title",
      "description",
      "category",
      "dateLabel",
      "source",
      "copyright",
      "badgeLabel",
    ];

    editableFields.forEach((field) => {
      if (Object.prototype.hasOwnProperty.call(updates, field)) {
        media[field] = updates[field];
      }
    });

    // Normalize image IDs received from FormData.
    if (typeof removeImageIds === "string") {
      try {
        removeImageIds = JSON.parse(removeImageIds);
      } catch {
        removeImageIds = [removeImageIds];
      }
    }

    if (!Array.isArray(removeImageIds)) {
      removeImageIds = [];
    }

    // Identify images to remove.
    const removedImages = media.images.filter((image) =>
      removeImageIds.includes(image._id.toString())
    );

    // Retain images that were not selected for removal.
    media.images = media.images.filter(
      (image) => !removeImageIds.includes(image._id.toString())
    );

    // Upload and append new images.
    for (const file of images) {
      const result = await uploadToCloudinary(file.buffer, {
        folder: `${MEDIA_FOLDER}/images`,
        resourceType: "image",
      });

      uploadedFiles.push({
        publicId: result.public_id,
        resourceType: "image",
      });

      media.images.push({
        url: result.secure_url,
        publicId: result.public_id,
        format: result.format || "",
        size: result.bytes || 0,
      });
    }

    // Keep track of the old document if it will be replaced/removed.
    let oldDocument = null;

    if (document || removeDocument) {
      if (media.document?.publicId) {
        oldDocument = {
          publicId: media.document.publicId,
          resourceType: "raw",
        };
      }

      if (document) {
  const result = await uploadToCloudinary(document.buffer, {
    folder: `${MEDIA_FOLDER}/documents`,
    resourceType: "raw",
    publicId: createDocumentPublicId(document.originalname),
  });

  uploadedFiles.push({
    publicId: result.public_id,
    resourceType: "raw",
  });

  media.document = {
    url: result.secure_url,
    publicId: result.public_id,
    originalName: document.originalname,
    format:
      document.originalname.split(".").pop()?.toLowerCase() || "",
    size: result.bytes || 0,
  };
} else {
  media.document = {
    url: "",
    publicId: "",
    originalName: "",
    format: "",
    size: 0,
  };
}


    }

    // Save changes before deleting old Cloudinary assets.
    await media.save();

    // Clean up removed images and replaced/removed document.
    const filesToDelete = [
      ...removedImages.map((image) => ({
        publicId: image.publicId,
        resourceType: "image",
      })),
      ...(oldDocument ? [oldDocument] : []),
    ];

    await Promise.allSettled(
      filesToDelete.map((file) =>
        deleteFromCloudinary(file.publicId, file.resourceType)
      )
    );

    return media;
  } catch (error) {
    // Clean up newly uploaded files if the update fails.
    await Promise.allSettled(
      uploadedFiles.map((file) =>
        deleteFromCloudinary(file.publicId, file.resourceType)
      )
    );

    throw error;
  }
};


/**
 * Reject a media submission.
 */
export const rejectMedia = async (
  mediaId,
  reviewerId,
  rejectionReason
) => {
  return Media.findOneAndUpdate(
    {
      _id: mediaId,
      status: "pending",
    },
    {
      $set: {
        status: "rejected",
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
        rejectionReason,
      },
    },
    {
      new: true,
      runValidators: true,
    }
  );
};

/**
 * Get approved records for the public Verified Records section.
 */
export const getVerifiedMedia = async ({
  page = 1,
  limit = 12,
  category = "all",
} = {}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageLimit = Math.min(100, Math.max(1, Number(limit) || 12));

  const query = {
    status: "approved",
  };

  if (category !== "all") {
    query.category = category;
  }

  const skip = (currentPage - 1) * pageLimit;

  const [records, total] = await Promise.all([
    Media.find(query)
      .select(
        "title description category dateLabel source badgeLabel images document createdAt"
      )
      .sort({ reviewedAt: -1, createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),

    Media.countDocuments(query),
  ]);

  const formattedRecords = records.map((record) => ({
    id: record._id,
    category: record.category,
    dateLabel: record.dateLabel,
    statusLabel: "Verified",
    badgeLabel: record.badgeLabel,
    title: record.title,
    description: record.description,
    source: record.source,
    image: record.images?.[0]?.url || null,
    images: record.images || [],
    document: record.document?.url ? record.document : null,
  }));

  return {
    records: formattedRecords,
    total,
    page: currentPage,
    limit: pageLimit,
    totalPages: Math.ceil(total / pageLimit),
  };
};

/**
 * Delete media and its associated Cloudinary files.
 */
export const deleteMedia = async (mediaId) => {
  const media = await Media.findById(mediaId);

  if (!media) {
    return null;
  }

  const cloudinaryFiles = [
    ...(media.images || []).map((image) => ({
      publicId: image.publicId,
      resourceType: "image",
    })),
  ];

  if (media.document?.publicId) {
    cloudinaryFiles.push({
      publicId: media.document.publicId,
      resourceType: "raw",
    });
  }

  // Remove Cloudinary files first.
  const deletionResults = await Promise.allSettled(
    cloudinaryFiles.map((file) =>
      deleteFromCloudinary(file.publicId, file.resourceType)
    )
  );

  const failedDeletions = deletionResults.filter(
    (result) => result.status === "rejected"
  );

  // Keep the database record if Cloudinary cleanup failed.
  if (failedDeletions.length > 0) {
    throw new Error(
      "Some media files could not be deleted from Cloudinary. Please retry."
    );
  }

  await Media.findByIdAndDelete(mediaId);

  return media;
};


/**
 * Get media for the shared PRO, Executive
 * and Year Set Leader media page.
 *
 * PRO and Executive: all media.
 * Year Set Leader: only their own uploads.
 */
export const getManageableMedia = async ({
  userId,
  role,
  search = "",
  status = "all",
  category = "all",
  page = 1,
  limit = 20,
} = {}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));

  const query = {};

  // Leaders can only see their own uploads.
  if (role === "yearSetLeader") {
    query.uploadedBy = userId;
  }

  if (status !== "all") {
    query.status = status;
  }

  if (category !== "all") {
    query.category = category;
  }

  if (search.trim()) {
    query.$text = {
      $search: search.trim(),
    };
  }

  const skip = (currentPage - 1) * pageLimit;

  const [media, total] = await Promise.all([
    Media.find(query)
      .populate("uploadedBy", "firstName lastName alumniId")
      .populate("reviewedBy", "firstName lastName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .lean(),

    Media.countDocuments(query),
  ]);

  return {
    media,
    total,
    page: currentPage,
    limit: pageLimit,
    totalPages: Math.ceil(total / pageLimit),
  };
};