
import mongoose from "mongoose";
import YearSet from "../../models/YearSet/yearSet.js";
import User from "../../models/User.js";

// ========================================
// GET ALL YEAR SETS (ADMIN)
// ========================================

export const getAllYearSetsController = async (req, res) => {
  try {
    const yearSets = await YearSet.find()
      .populate({
        path: "leaders",
        select: "firstName lastName otherNames email alumniId roles status",
      })
      .sort({ graduationYear: -1 })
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
// CREATE YEAR SET (ADMIN)
// ========================================

export const createYearSetController = async (req, res) => {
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

    const yearSet = await YearSet.create({
      name: `Class of ${year}`,
      graduationYear: year,
      status: status ?? "inactive",
      isRegistrationOpen: isRegistrationOpen ?? true,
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
// UPDATE YEAR SET STATUS
// ========================================

export const updateYearSetStatusController = async (req, res) => {
  try {
    const { yearSetId } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(yearSetId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Year Set ID.",
      });
    }

    if (!["active", "inactive"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or inactive.",
      });
    }

    const yearSet = await YearSet.findByIdAndUpdate(
      yearSetId,
      { status },
      { new: true, runValidators: true }
    ).populate(
      "leaders",
      "firstName lastName otherNames email alumniId roles status"
    );

    if (!yearSet) {
      return res.status(404).json({
        success: false,
        message: "Year Set not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Year Set ${
        status === "active" ? "activated" : "deactivated"
      } successfully.`,
      yearSet,
    });
  } catch (error) {
    console.error("Update Year Set status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update Year Set status.",
    });
  }
};

// ========================================
// UPDATE REGISTRATION STATUS
// ========================================

export const updateYearSetRegistrationController = async (req, res) => {
  try {
    const { yearSetId } = req.params;
    const { isRegistrationOpen } = req.body;

    if (!mongoose.isValidObjectId(yearSetId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Year Set ID.",
      });
    }

    if (typeof isRegistrationOpen !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "Registration status must be true or false.",
      });
    }

    const yearSet = await YearSet.findByIdAndUpdate(
      yearSetId,
      { isRegistrationOpen },
      { new: true, runValidators: true }
    ).populate(
      "leaders",
      "firstName lastName otherNames email alumniId roles status"
    );

    if (!yearSet) {
      return res.status(404).json({
        success: false,
        message: "Year Set not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Registration ${
        isRegistrationOpen ? "opened" : "closed"
      } successfully.`,
      yearSet,
    });
  } catch (error) {
    console.error("Update Year Set registration error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update registration status.",
    });
  }
};

// ========================================
// ASSIGN MULTIPLE YEAR SET LEADERS
// ========================================

export const updateYearSetLeadersController = async (req, res) => {
  try {
    const { yearSetId } = req.params;
    const { leaderIds } = req.body;

    if (!mongoose.isValidObjectId(yearSetId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid Year Set ID.",
      });
    }

    if (
      !Array.isArray(leaderIds) ||
      leaderIds.some((leaderId) => !mongoose.isValidObjectId(leaderId))
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid list of leader IDs.",
      });
    }

    const uniqueLeaderIds = [...new Set(leaderIds.map(String))];

    const yearSet = await YearSet.findById(yearSetId);

    if (!yearSet) {
      return res.status(404).json({
        success: false,
        message: "Year Set not found.",
      });
    }

    const selectedUsers = await User.find({
      _id: { $in: uniqueLeaderIds },
      yearSetId,
      status: "active",
    }).select("_id");

    if (selectedUsers.length !== uniqueLeaderIds.length) {
      return res.status(400).json({
        success: false,
        message:
          "One or more selected users are invalid, inactive, or belong to another Year Set.",
      });
    }

    const previousLeaderIds = yearSet.leaders.map(String);

    const removedLeaderIds = previousLeaderIds.filter(
      (leaderId) => !uniqueLeaderIds.includes(leaderId)
    );

    const addedLeaderIds = uniqueLeaderIds.filter(
      (leaderId) => !previousLeaderIds.includes(leaderId)
    );

    // Remove role only when a user is no longer leading any Year Set.
    if (removedLeaderIds.length > 0) {
      const stillAssigned = await YearSet.find({
        _id: { $ne: yearSetId },
        leaders: { $in: removedLeaderIds },
      }).distinct("leaders");

      const stillAssignedIds = new Set(stillAssigned.map(String));

      const usersToRemove = removedLeaderIds.filter(
        (leaderId) => !stillAssignedIds.has(leaderId)
      );

      if (usersToRemove.length > 0) {
        await User.updateMany(
          { _id: { $in: usersToRemove } },
          { $pull: { roles: "yearSetLeader" } }
        );
      }
    }

    // Add role without affecting any existing roles.
    if (addedLeaderIds.length > 0) {
      await User.updateMany(
        { _id: { $in: addedLeaderIds } },
        { $addToSet: { roles: "yearSetLeader" } }
      );
    }

    yearSet.leaders = uniqueLeaderIds;
    await yearSet.save();

    await yearSet.populate(
      "leaders",
      "firstName lastName otherNames email alumniId roles status"
    );

    return res.status(200).json({
      success: true,
      message: "Year Set Leaders updated successfully.",
      yearSet,
    });
  } catch (error) {
    console.error("Update Year Set Leaders error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update Year Set Leaders.",
    });
  }
};



