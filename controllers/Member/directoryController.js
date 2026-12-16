
import {
  updateDirectoryVisibility,
} from "../../services/Member/directoryVisibilityService.js";
import {
  getMemberDirectory,
} from "../../services/Member/memberDirectoryService.js";


export const updateVisibility = async (req, res) => {
  try {
    const updatedVisibility = await updateDirectoryVisibility(
      req.user._id,
      req.body,
      req
    );

    return res.status(200).json({
      success: true,
      message: "Directory visibility preferences updated successfully.",
      directoryVisibility: updatedVisibility,
    });
  } catch (error) {
    console.error("Update directory visibility error:", error);

    const validationErrors = [
      "Invalid visibility preferences.",
      "Invalid visibility field:",
      "must be a boolean.",
      "Invalid value for",
      "No visibility preferences provided.",
    ];

    const isValidationError = validationErrors.some((message) =>
      error.message?.includes(message)
    );

    if (error.message === "Member account not found.") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError
        ? error.message
        : "Unable to update directory visibility preferences. Please try again.",
    });
  }
};




// ========================================
// GET CLASS SET DIRECTORY
// ========================================

export const getClassSetDirectory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search = "",
      country = "",
    } = req.query;

    const result = await getMemberDirectory(
      req.user._id,
      "class-set",
      {
        page,
        limit,
        search,
        country,
      }
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get Class Set Directory error:", error);

    if (error.message === "Verified member account required.") {
      return res.status(403).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to fetch Class Set Directory.",
    });
  }
};


export const getGeneralDirectory = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search = "",
      country = "",
      yearSetId = "",
    } = req.query;

    const result = await getMemberDirectory(
      req.user._id,
      "all",
      {
        page,
        limit,
        search,
        country,
        yearSetId,
      }
    );

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get General Directory error:", error);

    if (error.message === "Verified member account required.") {
      return res.status(403).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to fetch General Member Directory.",
    });
  }
};