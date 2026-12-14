
import { getApplicationStatus } from "../../services/Auth/applicationStatusService.js";

export const applicationStatusController = async (req, res) => {
  try {
    const application = await getApplicationStatus(req.applicant._id);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

    return res.status(200).json({
      success: true,
      application,
    });
  } catch (error) {
    console.error("Application status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve your application status.",
    });
  }
};
