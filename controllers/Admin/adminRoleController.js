
import mongoose from "mongoose";
import User from "../../models/User.js";

const ASSIGNABLE_ROLES = ["admin", "executive", "pro"];

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// GET /api/admin/roles/members
export const searchRoleMembersController = async (req, res) => {
  try {
    const search = req.query.search?.trim() || "";
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 20)
    );

    const filter = { status: "active" };

    if (search) {
      const searchRegex = new RegExp(escapeRegex(search), "i");

      filter.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { email: searchRegex },
      ];
    }

    const [members, total] = await Promise.all([
      User.find(filter)
        .select("_id firstName lastName email roles yearSetId")
        .sort({ firstName: 1, lastName: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),

      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        members,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error("Role member search error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search members.",
    });
  }
};



// PATCH /api/admin/roles/:userId/assign
export const assignRoleController = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    if (!ASSIGNABLE_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "This role cannot be assigned from this page.",
      });
    }

    const member = await User.findOneAndUpdate(
      { _id: userId, status: "active" },
      { $addToSet: { roles: role } },
      { new: true, runValidators: true }
    ).select("_id firstName lastName email roles");

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Active member not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `${role} role assigned successfully.`,
      data: member,
    });
  } catch (error) {
    console.error("Assign role error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to assign role.",
    });
  }
};




// PATCH /api/admin/roles/:userId/revoke
export const revokeRoleController = async (req, res) => {
  try {
    const { userId } = req.params;
    const { role } = req.body;

    if (!mongoose.isValidObjectId(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    if (!ASSIGNABLE_ROLES.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "This role cannot be revoked from this page.",
      });
    }

    const member = await User.findOneAndUpdate(
      { _id: userId, status: "active" },
      { $pull: { roles: role } },
      { new: true, runValidators: true }
    ).select("_id firstName lastName email roles");

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Active member not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `${role} role revoked successfully.`,
      data: member,
    });
  } catch (error) {
    console.error("Revoke role error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to revoke role.",
    });
  }
};
