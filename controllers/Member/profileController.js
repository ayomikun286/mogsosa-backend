
import { updateMemberProfile } from "../../services/Member/profileService.js";

export const updateProfile = async (req, res) => {
  try {
    const updatedUser = await updateMemberProfile(
      req.user._id,
      req.body,
      req
    );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update member profile error:", error);

    const validationErrors = [
      "must be a string.",
      "cannot be empty.",
      "No valid profile fields provided.",
    ];

    const isValidationError =
      validationErrors.some((message) =>
        error.message?.includes(message)
      );

    return res.status(isValidationError ? 400 : 500).json({
      success: false,
      message: isValidationError
        ? error.message
        : "Unable to update your profile. Please try again.",
    });
  }
};
