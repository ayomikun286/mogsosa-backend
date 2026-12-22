
import { getAuditLogs } from "../../services/auditLog.service.js";

export const getAuditLogsController = async (req, res) => {
  try {
    const result = await getAuditLogs({
      search: req.query.search || "",
      area: req.query.area || "all",
      page: req.query.page || 1,
      limit: req.query.limit || 20,
    });

    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error("Get audit logs error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve audit logs.",
    });
  }
};
