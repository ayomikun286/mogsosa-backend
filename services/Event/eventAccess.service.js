
const PUBLISHED_EVENT_FILTER = {
    status: "published",
    publicationStatus: "published",
};

const EXECUTIVE_AUDIENCE_ROLES = ["executive"];

// A member must have an active account and verified email.
const isVerifiedMember = (user) => {
    return (
        user?.status === "active" &&
        user?.emailVerified === true
    );
};

// Public website: only events intended for everyone.
export const getPublicEventQuery = () => ({
    ...PUBLISHED_EVENT_FILTER,
    audience: "everyone",
});

// Members' portal: active, verified members only.
export const getMemberEventQuery = (user) => {
    if (!isVerifiedMember(user)) {
        throw new Error(
            "Only active, verified members can access member events."
        );
    }

    const roles = Array.isArray(user.roles) ? user.roles : [];

    const audienceConditions = [
        { audience: "everyone" },
        { audience: "verified_members" },
    ];

    if (user.yearSetId) {
        audienceConditions.push({
            audience: "class_set",
            yearSetIds: user.yearSetId,
        });
    }

    if (
        EXECUTIVE_AUDIENCE_ROLES.some((role) =>
            roles.includes(role)
        )
    ) {
        audienceConditions.push({
            audience: "executive_only",
        });
    }

    return {
        ...PUBLISHED_EVENT_FILTER,
        $or: audienceConditions,
    };
};
