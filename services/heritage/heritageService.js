
import Heritage from "../../models/Heritage.js";
import {
    uploadToCloudinary,
    deleteFromCloudinary,
} from "../cloudinaryUploadService.js";
import { randomUUID } from "node:crypto";

const HERITAGE_FOLDER = "mogsosa/heritage";

const createDocumentPublicId = (originalName = "document") => {
    const extension = originalName.includes(".")
        ? originalName.split(".").pop().toLowerCase()
        : "";

    return `document_${randomUUID()}${extension ? `.${extension}` : ""}`;
};

/**
 * Create one heritage submission with multiple images
 * and an optional document.
 */
export const createHeritage = async ({
    title,
    description = "",
    collectionType,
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
        // Upload images.
        const uploadedImages = [];

        for (const file of images) {
            const result = await uploadToCloudinary(file.buffer, {
                folder: `${HERITAGE_FOLDER}/images`,
                resourceType: "image",
            });

            uploadedFiles.push({
                publicId: result.public_id,
                resourceType: "image",
            });

            uploadedImages.push({
                url: result.secure_url,
                publicId: result.public_id,
                format: result.format || "",
                size: result.bytes || 0,
            });
        }

        // Upload optional document.
        let uploadedDocument = undefined;

        if (document) {
            const result = await uploadToCloudinary(document.buffer, {
                folder: `${HERITAGE_FOLDER}/documents`,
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

        const heritage = await Heritage.create({
            title,
            description,
            collectionType,
            dateLabel,
            source,
            copyright,
            badgeLabel,
            images: uploadedImages,
            document: uploadedDocument,
            uploadedBy,
            status: "pending",
        });

        return heritage;
    } catch (error) {
        // Clean up uploaded files if saving fails.
        await Promise.allSettled(
            uploadedFiles.map((file) =>
                deleteFromCloudinary(file.publicId, file.resourceType)
            )
        );

        throw error;
    }
};

/**
 * Get heritage submissions with search and filters.
 */
export const getHeritage = async ({
    search = "",
    status = "all",
    collectionType = "all",
    page = 1,
    limit = 20,
} = {}) => {
    const currentPage = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));

    const query = {};

    if (status !== "all") {
        query.status = status;
    }

    if (collectionType !== "all") {
        query.collectionType = collectionType;
    }

    const searchTerm = String(search || "").trim();

    if (searchTerm) {
        query.$text = {
            $search: searchTerm,
        };
    }

    const skip = (currentPage - 1) * pageLimit;

    const [heritage, total] = await Promise.all([
        Heritage.find(query)
            .populate("uploadedBy", "firstName lastName alumniId")
            .populate("reviewedBy", "firstName lastName")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(pageLimit)
            .lean(),

        Heritage.countDocuments(query),
    ]);

    return {
        heritage,
        total,
        page: currentPage,
        limit: pageLimit,
        totalPages: Math.ceil(total / pageLimit),
    };
};

/**
 * Get one heritage submission.
 */
export const getHeritageById = async (heritageId) => {
    return Heritage.findById(heritageId)
        .populate("uploadedBy", "firstName lastName alumniId")
        .populate("reviewedBy", "firstName lastName")
        .lean();
};

/**
 * Approve a heritage submission.
 */
export const approveHeritage = async (heritageId, reviewerId) => {
    return Heritage.findOneAndUpdate(
        {
            _id: heritageId,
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
 * Update an existing heritage submission.
 *
 * Existing images are retained unless their IDs are supplied
 * in removeImageIds. New images are appended.
 *
 * A new document replaces the existing document.
 */
export const updateHeritage = async ({
    heritageId,
    updates = {},
    images = [],
    document = null,
    removeImageIds = [],
    removeDocument = false,
}) => {
    const uploadedFiles = [];

    try {
        const heritage = await Heritage.findById(heritageId);

        if (!heritage) {
            return null;
        }

        // Fields PRO and Executive can edit.
        const editableFields = [
            "title",
            "description",
            "collectionType",
            "dateLabel",
            "source",
            "copyright",
            "badgeLabel",
        ];

        editableFields.forEach((field) => {
            if (Object.prototype.hasOwnProperty.call(updates, field)) {
                heritage[field] = updates[field];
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
        const removedImages = heritage.images.filter((image) =>
            removeImageIds.includes(image._id.toString())
        );

        // Retain images not selected for removal.
        heritage.images = heritage.images.filter(
            (image) => !removeImageIds.includes(image._id.toString())
        );

        // Upload and append new images.
        for (const file of images) {
            const result = await uploadToCloudinary(file.buffer, {
                folder: `${HERITAGE_FOLDER}/images`,
                resourceType: "image",
            });

            uploadedFiles.push({
                publicId: result.public_id,
                resourceType: "image",
            });

            heritage.images.push({
                url: result.secure_url,
                publicId: result.public_id,
                format: result.format || "",
                size: result.bytes || 0,
            });
        }

        // Track the old document if it will be replaced or removed.
        let oldDocument = null;

        if (document || removeDocument) {
            if (heritage.document?.publicId) {
                oldDocument = {
                    publicId: heritage.document.publicId,
                    resourceType: "raw",
                };
            }

            if (document) {
                const result = await uploadToCloudinary(document.buffer, {
                    folder: `${HERITAGE_FOLDER}/documents`,
                    resourceType: "raw",
                    publicId: createDocumentPublicId(document.originalname),
                });

                uploadedFiles.push({
                    publicId: result.public_id,
                    resourceType: "raw",
                });

                heritage.document = {
                    url: result.secure_url,
                    publicId: result.public_id,
                    originalName: document.originalname,
                    format:
                        document.originalname.split(".").pop()?.toLowerCase() || "",
                    size: result.bytes || 0,
                };
            } else {
                heritage.document = {
                    url: "",
                    publicId: "",
                    originalName: "",
                    format: "",
                    size: 0,
                };
            }
        }

        // Save changes before deleting old Cloudinary assets.
        await heritage.save();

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

        return heritage;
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
 * Reject a heritage submission.
 */
export const rejectHeritage = async (
    heritageId,
    reviewerId,
    rejectionReason
) => {
    return Heritage.findOneAndUpdate(
        {
            _id: heritageId,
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
 * Get approved heritage entries for the public page.
 */
export const getPublishedHeritage = async ({
    page = 1,
    limit = 12,
    collectionType = "all",
} = {}) => {
    const currentPage = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 12));

    const query = {
        status: "approved",
    };

    if (collectionType !== "all") {
        query.collectionType = collectionType;
    }

    const skip = (currentPage - 1) * pageLimit;

    const [records, total] = await Promise.all([
        Heritage.find(query)
            .select(
                "title description collectionType dateLabel source badgeLabel images document createdAt reviewedAt"
            )
            .sort({ reviewedAt: -1, createdAt: -1 })
            .skip(skip)
            .limit(pageLimit)
            .lean(),

        Heritage.countDocuments(query),
    ]);

    const formattedRecords = records.map((record) => ({
        id: record._id,
        collectionType: record.collectionType,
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
 * Delete heritage entry and associated Cloudinary files.
 */
export const deleteHeritage = async (heritageId) => {
    const heritage = await Heritage.findById(heritageId);

    if (!heritage) {
        return null;
    }

    const cloudinaryFiles = [
        ...(heritage.images || []).map((image) => ({
            publicId: image.publicId,
            resourceType: "image",
        })),
    ];

    if (heritage.document?.publicId) {
        cloudinaryFiles.push({
            publicId: heritage.document.publicId,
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
            "Some heritage files could not be deleted from Cloudinary. Please retry."
        );
    }

    await Heritage.findByIdAndDelete(heritageId);

    return heritage;
};

/**
 * Get heritage for the shared PRO, Executive
 * and Year Set Leader heritage page.
 *
 * PRO and Executive: all submissions.
 * Year Set Leader: only their own uploads.
 */
export const getManageableHeritage = async ({
    userId,
    role,
    search = "",
    status = "all",
    collectionType = "all",
    page = 1,
    limit = 20,
} = {}) => {
    const currentPage = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(100, Math.max(1, Number(limit) || 20));

    const query = {};

    // Leaders can only see their own uploads.
    const roles = Array.isArray(role) ? role : [role];

    if (
        roles.includes("yearSetLeader") &&
        !roles.some((item) => ["pro", "executive"].includes(item))
    ) {
        query.uploadedBy = userId;
    }


    if (status !== "all") {
        query.status = status;
    }

    if (collectionType !== "all") {
        query.collectionType = collectionType;
    }

    const searchTerm = String(search || "").trim();

    if (searchTerm) {
        query.$text = {
            $search: searchTerm,
        };
    }

    const skip = (currentPage - 1) * pageLimit;

    const [heritage, total] = await Promise.all([
        Heritage.find(query)
            .populate("uploadedBy", "firstName lastName alumniId")
            .populate("reviewedBy", "firstName lastName")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(pageLimit)
            .lean(),

        Heritage.countDocuments(query),
    ]);

    return {
        heritage,
        total,
        page: currentPage,
        limit: pageLimit,
        totalPages: Math.ceil(total / pageLimit),
    };
};
