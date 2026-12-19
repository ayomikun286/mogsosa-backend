
import {
  approveMember,
  requestMoreInformation,
  rejectMember,
  
} from "../../services/Approval/memberApprovalService.js";

import {getVerificationApplicants} from "../../services/Approval/verificationService.js";




// Approve application
export const adminApproveMemberController = async (req, res) => {
  try {
    const result = await approveMember({
      memberId: req.params.memberId,
      reviewerId: req.user._id,
      req,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Admin approval error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to approve application.",
    });
  }
};

// Request additional information
export const adminRequestMoreInformationController = async (req, res) => {
  try {
    const result = await requestMoreInformation({
      memberId: req.params.memberId,
      reviewerId: req.user._id,
      message: req.body.message,
      req,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Admin information request error:", error);

    return res.status(400).json({
      success: false,
      message:
        error.message || "Unable to request additional information.",
    });
  }
};

// Reject application
export const adminRejectMemberController = async (req, res) => {
  try {
    const result = await rejectMember({
      memberId: req.params.memberId,
      reviewerId: req.user._id,
      reason: req.body.reason,
      req,
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Admin rejection error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to reject application.",
    });
  }
};


// Get verification applicants
export const getVerificationApplicantsController = async (req, res) => {
  try {
    const result = await getVerificationApplicants(req.user);

    return res.status(200).json({
      success: true,
      message: "Verification applicants fetched successfully.",
      ...result,
    });
  } catch (error) {
    console.error("Get verification applicants error:", error);

    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Unable to fetch verification applicants.",
    });
  }
};