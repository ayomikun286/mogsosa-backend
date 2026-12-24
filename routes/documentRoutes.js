
import express from "express";

import {
    createDocumentController,
    getDocumentsController,
    getDocumentByIdController,
    updateDocumentController,
    updateDocumentStatusController,
    getPublishedDocumentsController,
    deleteDocumentController,
} from "../controllers/document/documentController.js";

import memberAuth from "../middleware/memberAuth.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import upload from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Verified members: published documents only
router.get(
    "/published",
    memberAuth,
    getPublishedDocumentsController
);

// PRO and Executive: create document
router.post(
    "/",
    memberAuth,
    authorizeRoles("pro", "executive"),
    upload.single("file"),
    createDocumentController
);

// PRO and Executive: view all documents
router.get(
    "/",
    memberAuth,
    authorizeRoles("pro", "executive"),
    getDocumentsController
);

// PRO and Executive: view one document
router.get(
    "/:documentId",
    memberAuth,
    authorizeRoles("pro", "executive"),
    getDocumentByIdController
);

// PRO and Executive: update document
router.patch(
    "/:documentId",
    memberAuth,
    authorizeRoles("pro", "executive"),
    upload.single("file"),
    updateDocumentController
);

// PRO and Executive: change document status
router.patch(
    "/:documentId/status",
    memberAuth,
    authorizeRoles("pro", "executive"),
    updateDocumentStatusController
);

// PRO and Executive: permanently delete document
router.delete(
    "/:documentId",
    memberAuth,
    authorizeRoles("pro", "executive"),
    deleteDocumentController
);

export default router;
