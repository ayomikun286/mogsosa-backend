
import User from "../../models/User.js";

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const getMemberDirectory = async (
  viewerId,
  scope,
  options = null
) => {
  if (!["class-set", "all"].includes(scope)) {
    throw new Error("Invalid directory scope.");
  }

  const viewer = await User.findById(viewerId)
    .select("yearSetId status emailVerified")
    .lean();

  if (!viewer || viewer.status !== "active" || !viewer.emailVerified) {
    throw new Error("Verified member account required.");
  }

  const memberFilter = {
    status: "active",
    emailVerified: true,
    "directoryVisibility.listedInDirectory": { $ne: false },
  };

  if (scope === "class-set") {
    memberFilter.yearSetId = viewer.yearSetId;
  }

  const viewerIdString = String(viewerId);
  const viewerSetId = String(viewer.yearSetId);

  // Visibility conditions for fields that have privacy settings.
  const locationVisibility = {
    $or: [
      { "directoryVisibility.townAndCountry": "all" },
      {
        "directoryVisibility.townAndCountry": "set",
        yearSetId: viewer.yearSetId,
      },
      {
        "directoryVisibility.townAndCountry": "me",
        _id: viewerId,
      },
    ],
  };

  const professionVisibility = {
    $or: [
      { "directoryVisibility.profession": "all" },
      {
        "directoryVisibility.profession": "set",
        yearSetId: viewer.yearSetId,
      },
      {
        "directoryVisibility.profession": "me",
        _id: viewerId,
      },
    ],
  };

  // Apply search and filters only when pagination options are supplied.
  if (options) {
    const {
      page = 1,
      limit = 20,
      search = "",
      country = "",
      yearSetId = "",
    } = options;

    if (yearSetId) {
      memberFilter.yearSetId = yearSetId;
    }

    const filters = [];

    const searchTerm = String(search).trim();

    if (searchTerm) {
      const regex = new RegExp(escapeRegex(searchTerm), "i");

      filters.push({
        $or: [
          { firstName: regex },
          { lastName: regex },
          { alumniId: regex },
          {
            $and: [
              { profession: regex },
              professionVisibility,
            ],
          },
        ],
      });
    }

    if (country) {
      filters.push({
        $and: [
          {
            country: new RegExp(
              `^${escapeRegex(String(country).trim())}$`,
              "i"
            ),
          },
          locationVisibility,
        ],
      });
    }

    if (filters.length) {
      memberFilter.$and = filters;
    }

    const safePage = Math.max(1, Number(page) || 1);
    const safeLimit = Math.min(
      50,
      Math.max(1, Number(limit) || 20)
    );

    const skip = (safePage - 1) * safeLimit;

    const [totalMembers, members] = await Promise.all([
      User.countDocuments(memberFilter),

      User.find(memberFilter)
        .select(
          "firstName lastName alumniId yearSetId country stateOrRegion profession bio directoryVisibility"
        )
        .populate({
          path: "yearSetId",
          select: "name graduationYear",
        })
        .sort({ lastName: 1, firstName: 1, _id: 1 })
        .skip(skip)
        .limit(safeLimit)
        .lean(),
    ]);

    const formattedMembers = members.map((member) => {
      const visibility = member.directoryVisibility || {};

      const isOwner = String(member._id) === viewerIdString;
      const isSameSet =
        String(member.yearSetId?._id) === viewerSetId;

      const canSeeLocation =
        visibility.townAndCountry === "all" ||
        (visibility.townAndCountry === "set" && isSameSet) ||
        (visibility.townAndCountry === "me" && isOwner);

      const canSeeProfession =
        visibility.profession === "all" ||
        (visibility.profession === "set" && isSameSet) ||
        (visibility.profession === "me" && isOwner);

      const canSeeBio =
        visibility.shortBio === "all" ||
        (visibility.shortBio === "set" && isSameSet) ||
        (visibility.shortBio === "me" && isOwner);

      return {
        _id: member._id,
        firstName: member.firstName,
        lastName: member.lastName,
        alumniId: member.alumniId || "",
        yearSet: member.yearSetId
          ? {
              _id: member.yearSetId._id,
              name: member.yearSetId.name,
              graduationYear: member.yearSetId.graduationYear,
            }
          : null,
        country: canSeeLocation ? member.country : "",
        stateOrRegion: canSeeLocation ? member.stateOrRegion : "",
        profession: canSeeProfession ? member.profession : "",
        bio: canSeeBio ? member.bio : "",
      };
    });

    const totalPages = Math.ceil(totalMembers / safeLimit);

    return {
      members: formattedMembers,
      totalMembers,
      currentPage: safePage,
      totalPages,
      hasMore: safePage < totalPages,
    };
  }

  // Preserve the existing unpaginated Class Set Directory behaviour.
  const members = await User.find(memberFilter)
    .select(
      "firstName lastName alumniId yearSetId country stateOrRegion profession bio directoryVisibility"
    )
    .populate({
      path: "yearSetId",
      select: "name graduationYear",
    })
    .sort({ lastName: 1, firstName: 1 })
    .lean();

  return members.map((member) => {
    const visibility = member.directoryVisibility || {};

    const isOwner = String(member._id) === viewerIdString;
    const isSameSet =
      String(member.yearSetId?._id) === viewerSetId;

    const canSeeLocation =
      visibility.townAndCountry === "all" ||
      (visibility.townAndCountry === "set" && isSameSet) ||
      (visibility.townAndCountry === "me" && isOwner);

    const canSeeProfession =
      visibility.profession === "all" ||
      (visibility.profession === "set" && isSameSet) ||
      (visibility.profession === "me" && isOwner);

    const canSeeBio =
      visibility.shortBio === "all" ||
      (visibility.shortBio === "set" && isSameSet) ||
      (visibility.shortBio === "me" && isOwner);

    return {
      _id: member._id,
      firstName: member.firstName,
      lastName: member.lastName,
      alumniId: member.alumniId || "",
      yearSet: member.yearSetId
        ? {
            name: member.yearSetId.name,
            graduationYear: member.yearSetId.graduationYear,
          }
        : null,
      country: canSeeLocation ? member.country : "",
      stateOrRegion: canSeeLocation ? member.stateOrRegion : "",
      profession: canSeeProfession ? member.profession : "",
      bio: canSeeBio ? member.bio : "",
    };
  });
};
