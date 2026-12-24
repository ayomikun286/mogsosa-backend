
import bcrypt from "bcrypt";
import User from "../../models/User.js";
import { createAuditLog } from "../auditLog.service.js";

export const changePasswordService = async ({
    userId,
    currentPassword,
    newPassword,
    req,
}) => {
    if (!userId || !currentPassword || !newPassword) {
        throw new Error("Current password and new password are required.");
    }

    const user = await User.findById(userId).select("+password");

    if (!user) {
        throw new Error("User account not found.");
    }

    // Verify the current password.
    const isPasswordValid = await bcrypt.compare(
        currentPassword,
        user.password
    );

    if (!isPasswordValid) {
        throw new Error("Your current password is incorrect.");
    }

    // Prevent reusing the current password.
    const isSamePassword = await bcrypt.compare(
        newPassword,
        user.password
    );

    if (isSamePassword) {
        throw new Error(
            "Your new password must be different from your current password."
        );
    }

    // Validate the new password.
    if (newPassword.length < 10 || !/\d/.test(newPassword)) {
        throw new Error(
            "Password must be at least 10 characters long and contain at least one number."
        );
    }

    // Hash and save the new password.
    user.password = await bcrypt.hash(newPassword, 12);

    // Invalidate any outstanding password reset token.
    user.passwordReset = {
        tokenHash: null,
        expiresAt: null,
        requestedAt: null,
    };

    await user.save();

    // Record successful password change.
    await createAuditLog({
        actor: user._id,
        action: "account.password_changed",
        resource: "User",
        resourceId: user._id,
        targetUser: user._id,
        details: {
            method: "authenticated_session",
        },
        req,
    });

    return {
        success: true,
        message: "Your password has been changed successfully.",
    };
};
