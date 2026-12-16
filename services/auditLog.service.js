
import AuditLog from "../models/AuditLog.js";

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
