
import {
  approveMember,
  requestMoreInformation,
  rejectMember,
} from "../../services/Approval/memberApprovalService.js";

// Approve application
export const yearSetApproveMemberController = async (req, res) => {
  try {
    const result = await approveMember({
      memberId: req.params.memberId,
      reviewerId: req.user._id,
      req
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Year Set Leader approval error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to approve application.",
    });
  }
};

// Request additional information
export const yearSetRequestMoreInformationController = async (req, res) => {
  try {
    const result = await requestMoreInformation({
      memberId: req.params.memberId,
      reviewerId: req.user._id,
      message: req.body.message,
      req
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Year Set Leader information request error:", error);

    return res.status(400).json({
      success: false,
      message:
        error.message || "Unable to request additional information.",
    });
  }
};

// Reject application
export const yearSetRejectMemberController = async (req, res) => {
  try {
    const result = await rejectMember({
      memberId: req.params.memberId,
      reviewerId: req.user._id,
      reason: req.body.reason,
      req
    });

    return res.status(200).json(result);
  } catch (error) {
    console.error("Year Set Leader rejection error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to reject application.",
    });
  }
};
