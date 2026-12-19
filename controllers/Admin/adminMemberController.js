import mongoose from "mongoose";
import User from "../../models/User.js";
import { createAuditLog } from "../../services/auditLog.service.js";
import YearSet from "../../models/YearSet/yearSet.js";

export const getAllMembersController = async (req, res) => {
  try {
    const {
      search = "",
      status = "all",
      yearSet = "all",
      page = 1,
      limit = 8,
    } = req.query;

    const currentPage = Math.max(1, Number(page) || 1);
    const pageSize = Math.min(100, Math.max(1, Number(limit) || 8));

    const filter = {
      status: { $in: ["active", "suspended"] },
    };

    // Status filter
    if (["active", "suspended"].includes(status)) {
      filter.status = status;
    }

    // Class Set filter
    if (yearSet !== "all") {
      if (!/^[0-9a-fA-F]{24}$/.test(yearSet)) {
        return res.status(400).json({
          success: false,
          message: "Invalid Class Set ID.",
        });
      }

      filter.yearSetId = yearSet;
    }

    // Search filter
    const searchTerm = search.trim();

    if (searchTerm) {
      const escapedSearch = searchTerm.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const searchRegex = new RegExp(escapedSearch, "i");

      filter.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { otherNames: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { alumniId: searchRegex },
      ];
    }

    const skip = (currentPage - 1) * pageSize;

    const [members, totalMembers] = await Promise.all([
      User.find(filter)
        .select(
          "firstName lastName otherNames email phone alumniId country stateOrRegion yearSetId roles emailVerified status createdAt updatedAt"
        )
        .populate("yearSetId", "name graduationYear")
        .sort({ createdAt: -1, _id: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),

      User.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(totalMembers / pageSize);

    return res.status(200).json({
      success: true,
      members,
      pagination: {
        currentPage,
        pageSize,
        totalMembers,
        totalPages,
        hasNextPage: currentPage < totalPages,
        hasPreviousPage: currentPage > 1,
      },
    });
  } catch (error) {
    console.error("Fetch all members error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch members.",
    });
  }
};

export const getMemberDetailsController = async (req, res) => {
  try {
    const { memberId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    const member = await User.findOne({
      _id: memberId,
      status: { $in: ["active", "suspended"] },
    })
      .select(
        "firstName lastName otherNames email phone alumniId country stateOrRegion profession bio preferredContact yearSetId roles emailVerified status directoryVisibility suspension startYear recognitionNote createdAt updatedAt"
      )
      .populate("yearSetId", "name graduationYear")
      .populate("suspension.suspendedBy", "firstName lastName")
      .populate("suspension.reactivatedBy", "firstName lastName")
      .lean();

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    return res.status(200).json({
      success: true,
      member,
    });
  } catch (error) {
    console.error("Fetch member details error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch member details.",
    });
  }
};

export const suspendMemberController = async (req, res) => {
  try {
    const { memberId } = req.params;
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    if (!reason || !reason.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a suspension reason.",
      });
    }

    const member = await User.findOneAndUpdate(
      {
        _id: memberId,
        status: "active",
      },
      {
        $set: {
          status: "suspended",
          "suspension.reason": reason.trim(),
          "suspension.suspendedBy": req.user._id,
          "suspension.suspendedAt": new Date(),
          "suspension.reactivatedBy": null,
          "suspension.reactivatedAt": null,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .select(
        "firstName lastName email alumniId status suspension"
      )
      .populate("suspension.suspendedBy", "firstName lastName")
      .lean();

    if (!member) {
      const existingMember = await User.findById(memberId)
        .select("status")
        .lean();

      if (!existingMember) {
        return res.status(404).json({
          success: false,
          message: "Member not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          existingMember.status === "suspended"
            ? "This member is already suspended."
            : "Only active members can be suspended.",
      });
    }


    await createAuditLog({
      actor: req.user._id,
      action: "member.suspended",
      resource: "User",
      resourceId: member._id,
      targetUser: member._id,
      details: {
        reason: reason.trim(),
      },
      req,
    });



    return res.status(200).json({
      success: true,
      message: "Member suspended successfully.",
      member,
    });
  } catch (error) {
    console.error("Suspend member error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to suspend member.",
    });
  }
};


export const reactivateMemberController = async (req, res) => {
  try {
    const { memberId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    const member = await User.findOneAndUpdate(
      {
        _id: memberId,
        status: "suspended",
      },
      {
        $set: {
          status: "active",
          "suspension.reactivatedBy": req.user._id,
          "suspension.reactivatedAt": new Date(),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    )
      .select(
        "firstName lastName email alumniId status suspension"
      )
      .populate("suspension.suspendedBy", "firstName lastName")
      .populate("suspension.reactivatedBy", "firstName lastName")
      .lean();

    if (!member) {
      const existingMember = await User.findById(memberId)
        .select("status")
        .lean();

      if (!existingMember) {
        return res.status(404).json({
          success: false,
          message: "Member not found.",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          existingMember.status === "active"
            ? "This member is already active."
            : "Only suspended members can be reactivated.",
      });
    }

    await createAuditLog({
      actor: req.user._id,
      action: "member.reactivated",
      resource: "User",
      resourceId: member._id,
      targetUser: member._id,
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Member reactivated successfully.",
      member,
    });
  } catch (error) {
    console.error("Reactivate member error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to reactivate member.",
    });
  }
};




export const updateMemberController = async (req, res) => {
  try {
    const { memberId } = req.params;

    const {
      firstName,
      lastName,
      otherNames,
      email,
      graduationYear,
      startYear,
      country,
      phone,
    } = req.body;

    // Validate member ID
    if (!mongoose.Types.ObjectId.isValid(memberId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid member ID.",
      });
    }

    // Validate allowed fields
    const allowedFields = [
      "firstName",
      "lastName",
      "otherNames",
      "email",
      "graduationYear",
      "startYear",
      "country",
      "phone",
    ];

    const suppliedFields = Object.keys(req.body);

    if (
      suppliedFields.length === 0 ||
      suppliedFields.some((field) => !allowedFields.includes(field))
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid or empty member update request.",
      });
    }

    // Find member
    const member = await User.findOne({
      _id: memberId,
      status: { $in: ["active", "suspended"] },
    });

    if (!member) {
      return res.status(404).json({
        success: false,
        message: "Member not found.",
      });
    }

    const updates = {};

    // Validate string fields
    const stringFields = [
      "firstName",
      "lastName",
      "otherNames",
      "email",
      "country",
      "phone",
    ];

    for (const field of stringFields) {
      if (req.body[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return res.status(400).json({
            success: false,
            message: `Invalid ${field} value.`,
          });
        }

        updates[field] = req.body[field].trim();
      }
    }

    // Validate required fields
    const requiredFields = [
      "firstName",
      "lastName",
      "email",
      "country",
      "phone",
    ];

    for (const field of requiredFields) {
      const value = updates[field] ?? member[field];

      if (!value) {
        return res.status(400).json({
          success: false,
          message: `${field} is required.`,
        });
      }
    }

    // Validate email
    if (updates.email !== undefined) {
      updates.email = updates.email.toLowerCase();

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!emailRegex.test(updates.email)) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid email address.",
        });
      }

      const existingEmail = await User.findOne({
        email: updates.email,
        _id: { $ne: member._id },
      })
        .select("_id")
        .lean();

      if (existingEmail) {
        return res.status(409).json({
          success: false,
          message: "This email address is already in use.",
        });
      }
    }

    // Find Class Set using graduation year
    if (graduationYear !== undefined) {
      const parsedGraduationYear = Number(graduationYear);

      if (
        !Number.isInteger(parsedGraduationYear) ||
        parsedGraduationYear < 1900
      ) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid graduation year.",
        });
      }

      const yearSet = await YearSet.findOne({
        graduationYear: parsedGraduationYear,
      }).select("_id graduationYear");

      if (!yearSet) {
        return res.status(404).json({
          success: false,
          message: "No Class Set exists for that graduation year.",
        });
      }

      updates.yearSetId = yearSet._id;
    }

    // Validate starting year
    if (startYear !== undefined) {
      if (startYear === null || startYear === "") {
        updates.startYear = null;
      } else {
        const parsedStartYear = Number(startYear);

        if (
          !Number.isInteger(parsedStartYear) ||
          parsedStartYear < 1900
        ) {
          return res.status(400).json({
            success: false,
            message: "Please provide a valid starting year.",
          });
        }

        updates.startYear = parsedStartYear;
      }
    }

    // Determine effective graduation year
    const effectiveYearSet =
      graduationYear !== undefined
        ? await YearSet.findOne({
            graduationYear: Number(graduationYear),
          }).select("graduationYear")
        : await YearSet.findById(member.yearSetId)
            .select("graduationYear")
            .lean();

    const effectiveStartYear =
      updates.startYear !== undefined
        ? updates.startYear
        : member.startYear;

    if (
      effectiveStartYear !== null &&
      effectiveStartYear !== undefined &&
      effectiveYearSet &&
      effectiveStartYear > effectiveYearSet.graduationYear
    ) {
      return res.status(400).json({
        success: false,
        message: "Starting year cannot be after graduation year.",
      });
    }

    // Check whether the email actually changed
    const emailChanged =
      updates.email !== undefined &&
      updates.email !== member.email;

    // No changes
    const changedFields = Object.keys(updates).filter((field) => {
      if (field === "yearSetId") {
        return member.yearSetId.toString() !== updates.yearSetId.toString();
      }

      return member[field] !== updates[field];
    });

    if (changedFields.length === 0) {
      return res.status(200).json({
        success: true,
        message: "No changes were made.",
        member: await User.findById(member._id)
          .select(
            "firstName lastName otherNames email phone country yearSetId startYear alumniId status emailVerified"
          )
          .populate("yearSetId", "name graduationYear")
          .lean(),
      });
    }

    // Apply approved changes
    Object.assign(member, updates);

    // Reset email verification only when email changes
    if (emailChanged) {
      member.emailVerified = false;
      member.emailVerification.tokenHash = null;
      member.emailVerification.expiresAt = null;
      member.emailVerification.sentAt = null;
      member.emailVerification.verifiedAt = null;
    }

    await member.save();

    // Audit log
    await createAuditLog({
      actor: req.user._id,
      action: "member.updated",
      resource: "User",
      resourceId: member._id,
      targetUser: member._id,
      details: {
        changedFields,
        emailChanged,
      },
      req,
    });

    // Return updated member
    const updatedMember = await User.findById(member._id)
      .select(
        "firstName lastName otherNames email phone country yearSetId startYear alumniId status emailVerified"
      )
      .populate("yearSetId", "name graduationYear")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Member details updated successfully.",
      member: updatedMember,
    });
  } catch (error) {
    console.error("Update member error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This email address is already in use.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to update member details.",
    });
  }
};





export const exportMembersController = async (req, res) => {
  try {
    const {
      search = "",
      status = "all",
      yearSet = "all",
    } = req.query;

    const filter = {
      status: { $in: ["active", "suspended"] },
    };

    // Status filter
    if (["active", "suspended"].includes(status)) {
      filter.status = status;
    }

    // Class Set filter
    if (yearSet !== "all") {
      if (!/^[0-9a-fA-F]{24}$/.test(yearSet)) {
        return res.status(400).json({
          success: false,
          message: "Invalid Class Set ID.",
        });
      }

      filter.yearSetId = yearSet;
    }

    // Search filter
    const searchTerm = search.trim();

    if (searchTerm) {
      const escapedSearch = searchTerm.replace(
        /[.*+?^${}()|[\]\\]/g,
        "\\$&"
      );

      const searchRegex = new RegExp(escapedSearch, "i");

      filter.$or = [
        { firstName: searchRegex },
        { lastName: searchRegex },
        { otherNames: searchRegex },
        { email: searchRegex },
        { phone: searchRegex },
        { alumniId: searchRegex },
      ];
    }

    const members = await User.find(filter)
      .select(
        "firstName lastName otherNames email phone alumniId country stateOrRegion yearSetId roles emailVerified status createdAt updatedAt"
      )
      .populate("yearSetId", "name graduationYear")
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      totalMembers: members.length,
      members,
    });
  } catch (error) {
    console.error("Export members error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to export members.",
    });
  }
};