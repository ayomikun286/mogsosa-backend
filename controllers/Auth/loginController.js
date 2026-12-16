
import { loginUser } from "../../services/Auth/loginService.js";

export const loginController = async (req, res) => {
  try {
    const result = await loginUser(req.body, req);

    // Only accounts that receive a session token get authenticated cookies.
    if (result.token) {
      const isMember = result.accessType === "member";

      res.cookie("mogsosa_session", result.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: isMember
          ? 7 * 24 * 60 * 60 * 1000
          : 30 * 60 * 1000,
        path: "/",
      });
    }

    // Never expose the JWT in the JSON response.
    const { token, ...responseData } = result;

    return res.status(200).json(responseData);

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || "Unable to log in. Please try again.",
    });
  }
};



export const logoutController = async (req, res) => {
  const cookieOptions = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };

  res.clearCookie("mogsosa_session", cookieOptions);
  res.clearCookie("token", cookieOptions);

  return res.status(200).json({
    success: true,
    message: "Logged out successfully.",
  });
};
