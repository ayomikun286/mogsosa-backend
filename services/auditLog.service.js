
import AuditLog from "../models/AuditLog.js";
import User from "../models/User.js";



export const createAuditLog = async ({
  actor = null,
  action,
  resource,
  resourceId = null,
  targetUser = null,
  details = {},
  req = null,
  session = null,
}) => {
  if (!action || !resource) {
    throw new Error("Audit action and resource are required.");
  }

  const auditLog = new AuditLog({
    actor: actor?._id || actor,
    action,
    resource,
    resourceId:
      resourceId !== null && resourceId !== undefined
        ? String(resourceId)
        : null,
    targetUser: targetUser?._id || targetUser,
    details,
    ipAddress: req?.ip || "",
    userAgent: req?.get?.("user-agent") || "",
  });

  if (session) {
    await auditLog.save({ session });
  } else {
    await auditLog.save();
  }

  return auditLog;
};






// Get audit logs
export const getAuditLogs = async ({
  search = "",
  area = "all",
  page = 1,
  limit = 20,
}) => {
  const currentPage = Math.max(1, Number(page) || 1);
  const perPage = Math.min(100, Math.max(1, Number(limit) || 20));

  const filter = {};

  // Area filtering
 
const areaPatterns = {
  verification: /approval|approved|verification|applicant/i,
  content: /announcement|socialmedia|content|media|heritage|archive/i,
  roles: /role|permission|access/i,
  members: /member|user|profile/i,
  settings: /setting|config/i,
};


  if (area !== "all" && areaPatterns[area]) {
    filter.$or = [
      { action: areaPatterns[area] },
      { resource: areaPatterns[area] },
    ];
  }

  // Search
  if (search.trim()) {
    const regex = new RegExp(
      search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );

    const matchingUsers = await User.find({
      $or: [
        { firstName: regex },
        { lastName: regex },
        { email: regex },
      ],
    }).distinct("_id");

    const searchConditions = [
      { action: regex },
      { resource: regex },
      { resourceId: regex },
      { ipAddress: regex },
      { actor: { $in: matchingUsers } },
      { targetUser: { $in: matchingUsers } },
    ];

    if (filter.$or) {
      filter.$and = [
        { $or: filter.$or },
        { $or: searchConditions },
      ];
      delete filter.$or;
    } else {
      filter.$or = searchConditions;
    }
  }

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .populate("actor", "firstName lastName email roles")
      .populate("targetUser", "firstName lastName email")
      .sort({ createdAt: -1 })
      .skip((currentPage - 1) * perPage)
      .limit(perPage)
      .lean(),

    AuditLog.countDocuments(filter),
  ]);

  return {
    logs,
    total,
    page: currentPage,
    limit: perPage,
    totalPages: Math.ceil(total / perPage),
  };
};
