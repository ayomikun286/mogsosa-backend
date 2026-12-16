import jwt from "jsonwebtoken";
import User from "../../models/User.js";




const createMemberToken = (user) => {
  return jwt.sign(
    {
      userId: user._id.toString(),
      type: "member",
      roles: user.roles,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    }
  );
};



export const upgradeApplicantSessionService = async ({
  applicantId,
}) => {
  if (!applicantId) {
    throw new Error("Applicant authentication is required.");
  }

  const user = await User.findById(applicantId).select(
    "_id roles status"
  );

  if (!user) {
    throw new Error("Account not found.");
  }

  if (user.status !== "active") {
    throw new Error(
      "Your account has not been approved yet."
    );
  }

  const token = createMemberToken(user);

  return {
    success: true,
    token,
    accessType: "member",
    accountStatus: user.status,
    message: "Your account is ready. Welcome to MOGSOSA!",
  };
};
