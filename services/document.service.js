
import mongoose from "mongoose";
import Document from "../models/Document.js";
import {
    uploadToCloudinary,
    deleteFromCloudinary,
} from "./cloudinaryUploadService.js";
import { createAuditLog } from "./auditLog.service.js";
import { randomUUID } from "node:crypto";

// ======================================================
// CONFIGURATION
// ======================================================

const DOCUMENT_FOLDER = "mogsosa/documents";
const DOCUMENT_RESOURCE_TYPE = "raw";

const DOCUMENT_CATEGORIES = [
    "constitution_governance",
    "policies",
    "guides_handbooks",
    "financial_reports",
    "forms_templates",
];

const DOCUMENT_STATUSES = [
    "draft",
    "published",
    "archived",
];

// ======================================================
// HELPERS
// ======================================================

const canManageDocuments = (user) => {
    const roles = Array.isArray(user?.roles) ? user.roles : [];

    return roles.includes("pro") || roles.includes("executive");
};

const validateDocumentPermission = (user) => {
    if (!user?._id) {
        throw new Error("Authenticated user is required.");
    }

    if (!canManageDocuments(user)) {
        throw new Error(
            "You do not have permission to manage documents."
        );
    }
};

const validateDocumentCategory = (category) => {
    if (!DOCUMENT_CATEGORIES.includes(category)) {
        throw new Error("Invalid document category.");
    }
};

const createDocumentPublicId = (originalName = "document") => {
    const extension = originalName.includes(".")
        ? originalName.split(".").pop().toLowerCase()
        : "";

    return `document_${randomUUID()}${extension ? `.${extension}` : ""}`;
};

const uploadDocumentFile = async (file) => {
    if (!file?.buffer || !file?.originalname) {
        throw new Error("Please select a valid document file.");
    }

    const result = await uploadToCloudinary(file.buffer, {
        folder: DOCUMENT_FOLDER,
        resourceType: DOCUMENT_RESOURCE_TYPE,
        publicId: createDocumentPublicId(file.originalname),
    });

    return {
        url: result.secure_url,
        publicId: result.public_id,
        originalName: file.originalname,
        format:
            file.originalname.split(".").pop()?.toLowerCase() || "",
        mimeType: file.mimetype || "",
        size: result.bytes || 0,
    };
};

const getPagination = (page, limit, defaultLimit = 20) => {
    const currentPage = Math.max(1, Number(page) || 1);
    const pageLimit = Math.min(
        100,
        Math.max(1, Number(limit) || defaultLimit)
    );

    return {
        currentPage,
        pageLimit,
        skip: (currentPage - 1) * pageLimit,
    };
};

// ======================================================
// CREATE DOCUMENT
// ======================================================

export const createDocument = async ({
    user,
    payload = {},
    file,
    req = null,
}) => {
    validateDocumentPermission(user);

    if (!payload || typeof payload !== "object") {
        throw new Error("Document details are required.");
    }

    const {
        title,
        description = "",
        category,
        status = "draft",
    } = payload;

    if (typeof title !== "string" || !title.trim()) {
        throw new Error("Document title is required.");
    }

    if (title.trim().length > 150) {
        throw new Error("Document title cannot exceed 150 characters.");
    }

    if (
        typeof description !== "string" ||
        description.trim().length > 2000
    ) {
        throw new Error("Document description cannot exceed 2000 characters.");
    }

    validateDocumentCategory(category);

    if (!["draft", "published"].includes(status)) {
        throw new Error("New documents can only be saved as drafts or published.");
    }

    if (!file) {
        throw new Error("A document file is required.");
    }

    let uploadedFile = null;

    try {
        uploadedFile = await uploadDocumentFile(file);

        const document = await Document.create({
            title: title.trim(),
            description: description.trim(),
            category,
            file: uploadedFile,
            status,
            uploadedBy: user._id,
        });

        await createAuditLog({
            actor: user,
            action:
                status === "published"
                    ? "document_created_and_published"
                    : "document_draft_created",
            resource: "document",
            resourceId: document._id,
            req,
            details: {
                title: document.title,
                category: document.category,
                status: document.status,
            },
        });

        return document;
    } catch (error) {
        // Only clean up the uploaded file if creation failed.
        // Do not remove it if the database record was already saved.
        if (uploadedFile && !(await Document.exists({
            "file.publicId": uploadedFile.publicId,
        }))) {
            await Promise.allSettled([
                deleteFromCloudinary(
                    uploadedFile.publicId,
                    DOCUMENT_RESOURCE_TYPE
                ),
            ]);
        }

        throw error;
    }
};

// ======================================================
// GET DOCUMENTS FOR MANAGEMENT
// ======================================================

export const getDocuments = async ({
    user,
    search = "",
    status = "all",
    category = "all",
    page = 1,
    limit = 20,
} = {}) => {
    validateDocumentPermission(user);

    const { currentPage, pageLimit, skip } = getPagination(
        page,
        limit
    );

    const query = {};

    if (status !== "all") {
        if (!DOCUMENT_STATUSES.includes(status)) {
            throw new Error("Invalid document status filter.");
        }

        query.status = status;
    }

    if (category !== "all") {
        validateDocumentCategory(category);
        query.category = category;
    }

    if (typeof search === "string" && search.trim()) {
        query.$text = {
            $search: search.trim(),
        };
    }

    const [documents, total] = await Promise.all([
        Document.find(query)
            .populate("uploadedBy", "firstName lastName alumniId")
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(pageLimit)
            .lean(),

        Document.countDocuments(query),
    ]);

    return {
        documents,
        total,
        page: currentPage,
        limit: pageLimit,
        totalPages: Math.ceil(total / pageLimit),
    };
};

// ======================================================
// GET ONE DOCUMENT
// ======================================================

export const getDocumentById = async (user, documentId) => {
    validateDocumentPermission(user);

    if (!mongoose.isValidObjectId(documentId)) {
        throw new Error("Invalid document ID.");
    }

    return Document.findById(documentId)
        .populate("uploadedBy", "firstName lastName alumniId")
        .lean();
};

// ======================================================
// UPDATE DOCUMENT
// ======================================================

export const updateDocument = async ({
    user,
    documentId,
    updates = {},
    file = null,
    req = null,
}) => {
    validateDocumentPermission(user);

    if (!mongoose.isValidObjectId(documentId)) {
        throw new Error("Invalid document ID.");
    }

    const document = await Document.findById(documentId);

    if (!document) {
        return null;
    }

    const editableFields = [
        "title",
        "description",
        "category",
    ];

    editableFields.forEach((field) => {
        if (Object.prototype.hasOwnProperty.call(updates, field)) {
            document[field] = updates[field];
        }
    });

    if (
        typeof document.title !== "string" ||
        !document.title.trim()
    ) {
        throw new Error("Document title is required.");
    }

    if (document.title.trim().length > 150) {
        throw new Error("Document title cannot exceed 150 characters.");
    }

    if (
        typeof document.description !== "string" ||
        document.description.trim().length > 2000
    ) {
        throw new Error("Document description cannot exceed 2000 characters.");
    }

    validateDocumentCategory(document.category);

    document.title = document.title.trim();
    document.description = document.description.trim();

    let uploadedFile = null;
    const oldFile = file
        ? {
            publicId: document.file.publicId,
            resourceType: DOCUMENT_RESOURCE_TYPE,
        }
        : null;

    try {
        if (file) {
            uploadedFile = await uploadDocumentFile(file);
            document.file = uploadedFile;
        }

        await document.save();
    } catch (error) {
        if (uploadedFile) {
            await Promise.allSettled([
                deleteFromCloudinary(
                    uploadedFile.publicId,
                    DOCUMENT_RESOURCE_TYPE
                ),
            ]);
        }

        throw error;
    }

    // Delete the old file only after the database update succeeds.
    if (oldFile?.publicId) {
        await deleteFromCloudinary(
            oldFile.publicId,
            oldFile.resourceType
        );
    }

    await createAuditLog({
        actor: user,
        action: file
            ? "document_updated_and_file_replaced"
            : "document_updated",
        resource: "document",
        resourceId: document._id,
        req,
        details: {
            title: document.title,
            category: document.category,
            status: document.status,
            fileReplaced: Boolean(file),
        },
    });

    return document;
};

// ======================================================
// UPDATE DOCUMENT STATUS
// ======================================================

export const updateDocumentStatus = async ({
    user,
    documentId,
    status,
    req = null,
}) => {
    validateDocumentPermission(user);

    if (!mongoose.isValidObjectId(documentId)) {
        throw new Error("Invalid document ID.");
    }

    if (!DOCUMENT_STATUSES.includes(status)) {
        throw new Error("Invalid document status.");
    }

    const document = await Document.findById(documentId);

    if (!document) {
        return null;
    }

    const previousStatus = document.status;

    if (previousStatus === status) {
        throw new Error(`Document is already ${status}.`);
    }

    document.status = status;

    await document.save();

    await createAuditLog({
        actor: user,
        action: `document_${status}`,
        resource: "document",
        resourceId: document._id,
        req,
        details: {
            title: document.title,
            previousStatus,
            newStatus: status,
        },
    });

    return document;
};

// ======================================================
// GET PUBLISHED DOCUMENTS
// ======================================================

export const getPublishedDocuments = async ({
    search = "",
    category = "all",
    page = 1,
    limit = 12,
} = {}) => {
    const { currentPage, pageLimit, skip } = getPagination(
        page,
        limit,
        12
    );

    const query = {
        status: "published",
    };

    if (category !== "all") {
        validateDocumentCategory(category);
        query.category = category;
    }

    if (typeof search === "string" && search.trim()) {
        query.$text = {
            $search: search.trim(),
        };
    }

    const [documents, total] = await Promise.all([
        Document.find(query)
            .select(
                "title description category file createdAt updatedAt"
            )
            .populate("uploadedBy", "firstName lastName")
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(pageLimit)
            .lean(),

        Document.countDocuments(query),
    ]);

    return {
        documents,
        total,
        page: currentPage,
        limit: pageLimit,
        totalPages: Math.ceil(total / pageLimit),
    };
};

// ======================================================
// DELETE DOCUMENT
// ======================================================

export const deleteDocument = async ({
    user,
    documentId,
    req = null,
}) => {
    validateDocumentPermission(user);

    if (!mongoose.isValidObjectId(documentId)) {
        throw new Error("Invalid document ID.");
    }

    const document = await Document.findById(documentId);

    if (!document) {
        return null;
    }

    // Delete Cloudinary file first.
    await deleteFromCloudinary(
        document.file.publicId,
        DOCUMENT_RESOURCE_TYPE
    );

    await Document.findByIdAndDelete(documentId);

    await createAuditLog({
        actor: user,
        action: "document_deleted",
        resource: "document",
        resourceId: document._id,
        req,
        details: {
            title: document.title,
            category: document.category,
            status: document.status,
        },
    });

    return document;
};
