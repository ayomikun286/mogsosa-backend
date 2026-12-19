
import express from "express";

import memberAuth from "../../middleware/memberAuth.js";
import authorizeRoles from "../../middleware/authorizeRoles.js";

import {
  getAllYearSetsController,
  createYearSetController,
  updateYearSetStatusController,
  updateYearSetRegistrationController,
  updateYearSetLeadersController,
} from "../../controllers/Admin/adminYearSetController.js";

const router = express.Router();

// All routes require admin or executive access
router.use(memberAuth, authorizeRoles("admin", "executive"));

// Get all Year Sets
router.get("/", getAllYearSetsController);

// Create a Year Set
router.post("/", createYearSetController);

// Activate or deactivate a Year Set
router.patch("/:yearSetId/status", updateYearSetStatusController);

// Open or close registration
router.patch(
  "/:yearSetId/registration",
  updateYearSetRegistrationController
);

// Assign or remove multiple Year Set Leaders
router.patch("/:yearSetId/leaders", updateYearSetLeadersController);

export default router;
