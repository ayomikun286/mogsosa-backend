
import { resetPasswordService } from "../../services/Auth/resetPasswordService.js";

export const resetPasswordController = async (req, res) => {
  try {
    const { token, password } = req.body;

    const result = await resetPasswordService({
      token,
      password,
      req
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Reset password error:", error);

    return res.status(400).json({
      success: false,
      message:
        error.message || "Unable to reset your password. Please try again.",
    });
  }
};
