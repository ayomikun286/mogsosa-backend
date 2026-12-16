
import { getMemberDataCopy } from "../../services/Member/downloadMemberDataService.js";

export const downloadMemberData = async (req, res) => {
  try {
    const memberData = await getMemberDataCopy(req.user._id);

    const fileName = `MOGSOSA-member-data-${Date.now()}.json`;

    return res
      .status(200)
      .set({
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      })
      .send(JSON.stringify(memberData, null, 2));
  } catch (error) {
    console.error("Download member data error:", error);

    if (error.message === "Member account not found.") {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to download your information. Please try again.",
    });
  }
};
