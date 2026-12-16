
import jwt from "jsonwebtoken";
import User from "../../models/User.js";

export const getCurrentSessionController = async (req, res) => {
  try {
    const token = req.cookies?.mogsosa_session;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "No active session.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const allowedTypes = ["member", "applicant"];

    if (!decoded.userId || !allowedTypes.includes(decoded.type)) {
      return res.status(401).json({
        success: false,
        message: "Invalid session.",
      });
    }

    const user = await User.findById(decoded.userId)
      .select(
        "firstName lastName email phone otherNames country stateOrRegion profession bio directoryVisibility roles status emailVerified alumniId yearSetId approval.reviewedBy approval.reviewedAt"
      )
      .populate({
        path: "yearSetId",
        select: "name graduationYear",
      })
      .populate({
        path: "approval.reviewedBy",
        select: "firstName lastName roles",
      })
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account not found.",
      });
    }

    // Applicant sessions remain valid throughout the application lifecycle.
    const applicantStatuses = [
      "pending_email_verification",
      "pending_approval",
      "more_information_requested",
      "rejected",
    ];

    if (
      decoded.type === "applicant" &&
      !applicantStatuses.includes(user.status)
    ) {
      return res.status(401).json({
        success: false,
        message: "Applicant session is no longer valid.",
      });
    }

    // Member sessions are only valid for active accounts.
    if (decoded.type === "member" && user.status !== "active") {
      return res.status(401).json({
        success: false,
        message: "Member session is no longer valid.",
      });
    }

    return res.status(200).json({
      success: true,
      user,
      accountStatus: user.status,
      accessType: decoded.type,
    });

  } catch (error) {
    if (
      error.name === "JsonWebTokenError" ||
      error.name === "TokenExpiredError"
    ) {
      return res.status(401).json({
        success: false,
        message: "Session expired or invalid.",
      });
    }

    console.error("Current session error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify your session.",
    });
  }
};
