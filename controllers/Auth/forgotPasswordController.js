import { forgotPasswordService } from "../../services/Auth/forgotPasswordService.js";

export const forgotPasswordController = async (req, res) => {
  try {
    const { email } = req.body;

    const result = await forgotPasswordService(email, req);

    return res.status(200).json(result);
  } catch (error) {
    console.error("Forgot password error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to process your request. Please try again later.",
    });
  }
};