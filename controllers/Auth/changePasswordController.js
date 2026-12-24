import { changePasswordService } from "../../services/Auth/changePassword.service.js";

export const changePasswordController = async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        const result = await changePasswordService({
            userId: req.user._id,
            currentPassword,
            newPassword,
            req,
        });

        return res.status(200).json(result);
    } catch (error) {
        console.error("Change password error:", error);

        return res.status(400).json({
            success: false,
            message: error.message || "Unable to change password.",
        });
    }
};