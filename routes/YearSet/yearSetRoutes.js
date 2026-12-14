import express from "express";

import {
  getAllYearSets,
  getAvailableYearSets,
  createYearSet,
  updateYearSetSettings,
} from "../../controllers/YearSet/yearSetController.js";



const router = express.Router();

// Public signup route
router.get("/available", getAvailableYearSets);




// Admin routes
router.get("/", getAllYearSets);
router.post("/", createYearSet);
router.patch("/:id/settings", updateYearSetSettings);

export default router;