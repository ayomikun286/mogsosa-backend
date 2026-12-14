import jwt from "jsonwebtoken";
import registerUser from "../../services/Auth/registerService.js";
import verifyEmail from "../../services/Auth/verifyEmailService.js";
import resendVerification from "../../services/Auth/resendVerificationService.js";

import changeEmail from "../../services/Auth/changeEmailService.js";

// REGISTER CONTROLLER
export const registerController = async (req, res) => {
  try {
    const { website, formStartedAt } = req.body;

    if (website) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission.",
      });
    }

    const startedAt = Number(formStartedAt);
    const now = Date.now();

    if (
      !Number.isFinite(startedAt) ||
      startedAt <= 0 ||
      startedAt > now ||
      now - startedAt < 3000
    ) {
      return res.status(400).json({
        success: false,
        message: "Please try submitting the form again.",
      });
    }

    const result = await registerUser(req.body);

    // Store temporary verification session in HttpOnly cookie
    res.cookie("mogsosa_session", result.sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 60 * 1000,
      path: "/",
    });

    const { sessionToken, ...responseData } = result;

    return res.status(201).json({
      success: true,
      ...responseData,
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || "Registration failed.",
    });
  }
};





// VERIFY EMAIL CONTROLLER ///
export const verifyEmailController = async (req, res) => {
  try {
    const { token } = req.body;

    // Verify email and update account status
    const result = await verifyEmail(token);

    // Generate a fresh applicant session
    const sessionToken = jwt.sign(
      {
        userId: result.userId.toString(),
        type: "applicant",
      },
      process.env.JWT_SECRET,
      { expiresIn: "30m" }
    );

    // Store applicant session in HttpOnly cookie
    res.cookie("mogsosa_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 30 * 60 * 1000,
      path: "/",
    });

    return res.status(200).json({
      success: true,
      message: result.message,
      accountStatus: result.accountStatus,
      accessType: "applicant",
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};



export const resendVerificationController = async (req, res) => {
  try {
    const { email } = req.body;

    const result = await resendVerification(email);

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


export const changeEmailController = async (req, res) => {
  try {
    const { currentEmail, newEmail, password } = req.body;

    const result = await changeEmail({
      currentEmail,
      newEmail,
      password,
    });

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