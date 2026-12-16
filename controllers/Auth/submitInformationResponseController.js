
import {
  submitInformationResponseService,
} from "../../services/Approval/submitInformationResponseService.js";

export const submitInformationResponseController = async (req, res) => {
  try {
    const result = await submitInformationResponseService({
      applicantId: req.applicant._id,
      response: req.body.response,
      req
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Submit information response error:", error);

    return res.status(400).json({
      success: false,
      message:
        error.message || "Unable to submit your response.",
    });
  }
};
