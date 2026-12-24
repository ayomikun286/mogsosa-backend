
import mongoose from "mongoose";

import {
    createDocument,
    getDocuments,
    getDocumentById,
    updateDocument,
    updateDocumentStatus,
    getPublishedDocuments,
    deleteDocument,
} from "../../services/document.service.js";

import { createAuditLog } from "../../services/auditLog.service.js";

const DOCUMENT_CATEGORIES = [
    "constitution_governance",
    "policies",
    "guides_handbooks",
    "financial_reports",
    "forms_templates",
];

// Create document
export const createDocumentController = async (req, res) => {
    try {
        const { title, description, category, status = "draft" } = req.body;
        const file = req.file || null;

        if (!title?.trim() || !category) {
            return res.status(400).json({
                success: false,
                message: "Title and category are required.",
            });
        }

        if (!DOCUMENT_CATEGORIES.includes(category)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document category.",
            });
        }

        if (!file) {
            return res.status(400).json({
                success: false,
                message: "A document file is required.",
            });
        }

        if (!["draft", "published"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document status.",
            });
        }

        const document = await createDocument({
            user: req.user,
            payload: {
                title,
                description,
                category,
                status,
            },
            file,
            req,
        });

        await createAuditLog({
            actor: req.user._id,
            action: "document.created",
            resource: "document",
            resourceId: document._id,
            details: {
                title: document.title,
                category: document.category,
                status: document.status,
            },
            req,
        });

        return res.status(201).json({
            success: true,
            message: "Document created successfully.",
            document,
        });
    } catch (error) {
        console.error("Create document error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to create document.",
        });
    }
};


// Get documents for management
export const getDocumentsController = async (req, res) => {
    try {
        const result = await getDocuments({
            user: req.user,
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
        console.error("Get documents error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve documents.",
        });
    }
};


// Get one document
export const getDocumentByIdController = async (req, res) => {
    try {
        const { documentId } = req.params;

        if (!mongoose.isValidObjectId(documentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID.",
            });
        }

        const document = await getDocumentById(req.user, documentId);

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found.",
            });
        }

        return res.status(200).json({
            success: true,
            document,
        });
    } catch (error) {
        console.error("Get document by ID error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve document.",
        });
    }
};


// Update document
export const updateDocumentController = async (req, res) => {
    try {
        const { documentId } = req.params;

        if (!mongoose.isValidObjectId(documentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID.",
            });
        }

        const { title, description, category } = req.body;

        if (title !== undefined && !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Title cannot be empty.",
            });
        }

        if (
            category !== undefined &&
            !DOCUMENT_CATEGORIES.includes(category)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid document category.",
            });
        }

        const updates = {
            title,
            description,
            category,
        };

        Object.keys(updates).forEach((key) => {
            if (updates[key] === undefined) {
                delete updates[key];
            }
        });

        const document = await updateDocument({
            user: req.user,
            documentId,
            updates,
            file: req.file || null,
            req,
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found.",
            });
        }

        await createAuditLog({
            actor: req.user._id,
            action: "document.updated",
            resource: "document",
            resourceId: document._id,
            details: {
                title: document.title,
                category: document.category,
                fileReplaced: Boolean(req.file),
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Document updated successfully.",
            document,
        });
    } catch (error) {
        console.error("Update document error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to update document.",
        });
    }
};


// Change document status
export const updateDocumentStatusController = async (req, res) => {
    try {
        const { documentId } = req.params;
        const { status } = req.body;

        if (!mongoose.isValidObjectId(documentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID.",
            });
        }

        if (!["draft", "published", "archived"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document status.",
            });
        }

        const document = await updateDocumentStatus({
            user: req.user,
            documentId,
            status,
            req,
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found.",
            });
        }

        await createAuditLog({
            actor: req.user._id,
            action: "document.status_changed",
            resource: "document",
            resourceId: document._id,
            details: {
                title: document.title,
                status,
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: `Document ${status} successfully.`,
            document,
        });
    } catch (error) {
        console.error("Update document status error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to update document status.",
        });
    }
};


// Get published documents for members
export const getPublishedDocumentsController = async (req, res) => {
    try {
        const result = await getPublishedDocuments({
            search: req.query.search || "",
            category: req.query.category || "all",
            page: req.query.page || 1,
            limit: req.query.limit || 12,
        });

        return res.status(200).json({
            success: true,
            ...result,
        });
    } catch (error) {
        console.error("Get published documents error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve published documents.",
        });
    }
};


// Permanently delete document
export const deleteDocumentController = async (req, res) => {
    try {
        const { documentId } = req.params;

        if (!mongoose.isValidObjectId(documentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID.",
            });
        }

        const document = await deleteDocument({
            user: req.user,
            documentId,
            req,
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found.",
            });
        }

        await createAuditLog({
            actor: req.user._id,
            action: "document.deleted",
            resource: "document",
            resourceId: document._id,
            details: {
                title: document.title,
                category: document.category,
            },
            req,
        });

        return res.status(200).json({
            success: true,
            message: "Document deleted successfully.",
        });
    } catch (error) {
        console.error("Delete document error:", error);

        return res.status(500).json({
            success: false,
            message: error.message || "Unable to delete document.",
        });
    }
};
