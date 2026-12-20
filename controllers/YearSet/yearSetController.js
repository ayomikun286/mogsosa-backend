
import mongoose from "mongoose";
import YearSet from "../../models/YearSet/yearSet.js";

// ========================================
// GET ALL YEAR SETS (ADMIN)
// ========================================

export const getAllYearSets = async (req, res) => {
  try {
    const yearSets = await YearSet.find()
      .sort({ graduationYear: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: yearSets.length,
      yearSets,
    });
  } catch (error) {
    console.error("Get all Year Sets error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch Year Sets.",
    });
  }
};

// ========================================
// GET AVAILABLE YEAR SETS (SIGNUP)
// ========================================


export const getAvailableYearSets = async (req, res) => {
  try {
    const yearSets = await YearSet.find({
      isRegistrationOpen: true,
    })
      .select("name graduationYear leaders")
      .populate({
        path: "leaders",
        select: "firstName lastName fullName",
      })
      .sort({ graduationYear: 1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: yearSets.length,
      yearSets,
    });
  } catch (error) {
    console.error("Get available Year Sets error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch available Year Sets.",
    });
  }
};


// ========================================
// CREATE YEAR SET (ADMIN)
// ========================================

export const createYearSet = async (req, res) => {
  try {
    const { graduationYear, status, isRegistrationOpen, description } =
      req.body;

    const year = Number(graduationYear);

    if (
      !Number.isInteger(year) ||
      year < 1900 ||
      year > new Date().getFullYear()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid graduation year.",
      });
    }

    if (
      status !== undefined &&
      !["active", "inactive"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Year Set status.",
      });
    }

    if (
      isRegistrationOpen !== undefined &&
      typeof isRegistrationOpen !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "isRegistrationOpen must be a boolean.",
      });
    }

    const finalStatus = status ?? "inactive";
    const finalRegistrationStatus = isRegistrationOpen ?? true;

    const yearSet = await YearSet.create({
      name: `Class of ${year}`,
      graduationYear: year,
      status: finalStatus,
      isRegistrationOpen: finalRegistrationStatus,
      description,
    });

    return res.status(201).json({
      success: true,
      message: "Year Set created successfully.",
      yearSet,
    });
  } catch (error) {
    console.error("Create Year Set error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A Year Set for this graduation year already exists.",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create Year Set.",
    });
  }
};

// ========================================
// UPDATE YEAR SET SETTINGS (ADMIN)
// ========================================

export const updateYearSetSettings = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, isRegistrationOpen } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Year Set ID.",
      });
    }

    if (status === undefined && isRegistrationOpen === undefined) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one setting to update.",
      });
    }

    if (
      status !== undefined &&
      !["active", "inactive"].includes(status)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Year Set status.",
      });
    }

    if (
      isRegistrationOpen !== undefined &&
      typeof isRegistrationOpen !== "boolean"
    ) {
      return res.status(400).json({
        success: false,
        message: "isRegistrationOpen must be a boolean.",
      });
    }

    const yearSet = await YearSet.findById(id);

    if (!yearSet) {
      return res.status(404).json({
        success: false,
        message: "Year Set not found.",
      });
    }

    if (status !== undefined) {
      yearSet.status = status;
    }

    if (isRegistrationOpen !== undefined) {
      yearSet.isRegistrationOpen = isRegistrationOpen;
    }

    await yearSet.save();

    return res.status(200).json({
      success: true,
      message: "Year Set settings updated successfully.",
      yearSet,
    });
  } catch (error) {
    console.error("Update Year Set settings error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update Year Set settings.",
    });
  }
};
