
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const memberAuth = async (req, res, next) => {
  try {
    const cookieToken = req.cookies?.mogsosa_session;

    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith("Bearer ")
      ? authHeader.split(" ")[1]
      : null;

    const token = cookieToken || bearerToken;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.userId || decoded.type !== "member") {
      return res.status(403).json({
        success: false,
        message: "Member access required.",
      });
    }

    const user = await User.findById(decoded.userId)
      .select("_id email emailVerified status roles yearSetId");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Account not found.",
      });
    }

    if (user.status !== "active") {
      return res.status(403).json({
        success: false,
        message: "Your account is not active.",
        accountStatus: user.status,
      });
    }

    req.user = user;

    next();
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError"
    ) {
      return res.status(401).json({
        success: false,
        message:
          error.name === "TokenExpiredError"
            ? "Your session has expired. Please log in again."
            : "Invalid authentication token.",
      });
    }

    console.error("Member authentication error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to authenticate your session.",
    });
  }
};

export default memberAuth;
