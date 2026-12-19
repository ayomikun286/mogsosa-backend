
import resendVerification from "../../services/Auth/resendVerificationService.js";

export const resendMemberVerificationController = async (req, res) => {
  try {
    const email = req.user.email;

    const result = await resendVerification(email, req);

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};
