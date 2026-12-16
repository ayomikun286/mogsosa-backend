import { getMemberYearSet } from "../../services/Member/yearSetService.js";

export const getMyYearSet = async (req, res) => {
  try {
    const yearSet = await getMemberYearSet(req.user._id);

    return res.status(200).json({
      success: true,
      yearSet,
    });
  } catch (error) {
    console.error("Get member year set error:", error);

    return res.status(400).json({
      success: false,
      message: error.message || "Unable to retrieve your Class Set.",
    });
  }
};