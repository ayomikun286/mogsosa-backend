import User from "../../models/User.js";

export const getAllMembersController = async (req, res) => {
  try {
    const members = await User.find()
      .select(
        "firstName lastName otherNames email phone alumniId country stateOrRegion yearSetId roles emailVerified status registration approval informationRequests createdAt updatedAt"
      )
      .populate("yearSetId", "name graduationYear")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: members.length,
      members,
    });
  } catch (error) {
    console.error("Fetch all members error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to fetch members.",
    });
  }
};