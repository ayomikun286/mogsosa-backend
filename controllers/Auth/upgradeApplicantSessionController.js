
import {
  upgradeApplicantSessionService,
} from "../../services/Auth/upgradeApplicantSessionService.js";

export const upgradeApplicantSessionController = async (req, res) => {
  try {
    const result = await upgradeApplicantSessionService({
      applicantId: req.applicant._id,
    });

    // Replace the applicant session with a member session.
    res.cookie("mogsosa_session", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: "/",
    });

    // Never expose the JWT in the response.
    const { token, ...responseData } = result;

    return res.status(200).json(responseData);
  } catch (error) {
    console.error("Applicant session upgrade error:", error);

    return res.status(400).json({
      success: false,
      message:
        error.message ||
        "Unable to upgrade your session. Please try again.",
    });
  }
};
