
import User from "../../models/User.js";
import YearSet from "../../models/YearSet/yearSet.js";

const VERIFICATION_STATUSES = [
  "pending_email_verification",
  "pending_approval",
  "more_information_requested",
  "active",
  "rejected",
];

const mapApplicantStatus = (status) => {
  const statusMap = {
    pending_approval: {
      status: "to_review",
      statusLabel: "To review",
    },
    more_information_requested: {
      status: "waiting_applicant",
      statusLabel: "Waiting for applicant",
    },
    pending_email_verification: {
      status: "awaiting_email",
      statusLabel: "Awaiting email",
    },
    active: {
      status: "completed",
      statusLabel: "Approved",
    },
    rejected: {
      status: "completed",
      statusLabel: "Rejected",
    },
  };

  return statusMap[status];
};

const formatDate = (date) => {
  if (!date) return "";

  return new Date(date).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateTime = (date) => {
  if (!date) return "";

  return new Date(date).toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const getUserName = (user, fallback = "System") => {
  if (!user) return fallback;

  if (typeof user === "string") return fallback;

  return [
    user.firstName,
    user.otherNames,
    user.lastName,
  ]
    .filter(Boolean)
    .join(" ") || fallback;
};

const buildApplicantHistory = (applicant) => {
  const history = [];

  const addHistory = ({
    id,
    title,
    actor,
    timestamp,
    message = "",
  }) => {
    if (!timestamp) return;

    history.push({
      id: String(id),
      title,
      actor,
      timestamp: formatDateTime(timestamp),
      message,
      sortDate: new Date(timestamp).getTime(),
    });
  };

  // 1. Application submitted
  addHistory({
    id: "application-submitted",
    title: "Application submitted",
    actor: "Applicant",
    timestamp: applicant.registration?.submittedAt,
  });

  // 2. Email verified
  addHistory({
    id: "email-verified",
    title: "Email address verified",
    actor: "System",
    timestamp: applicant.emailVerification?.verifiedAt,
  });

  const approvalHistory = applicant.approval?.history || [];

  // Track existing information-request history events
  // to avoid duplicating entries from informationRequests.
  const hasMatchingHistoryEvent = (action, timestamp) => {
    if (!timestamp) return false;

    const targetTime = new Date(timestamp).getTime();

    return approvalHistory.some((entry) => {
      if (entry.action !== action || !entry.createdAt) {
        return false;
      }

      const historyTime = new Date(entry.createdAt).getTime();

      return Math.abs(historyTime - targetTime) <= 5000;
    });
  };

  // 3. Admin actions and applicant responses
  const actionDetails = {
    approved: {
      title: "Application approved",
      fallbackActor: "Admin",
    },
    rejected: {
      title: "Application rejected",
      fallbackActor: "Admin",
    },
    information_requested: {
      title: "More information requested",
      fallbackActor: "Admin",
    },
    information_submitted: {
      title: "Additional information provided",
      fallbackActor: "Applicant",
    },
  };

  approvalHistory.forEach((entry) => {
    const details = actionDetails[entry.action];

    if (!details) return;

    addHistory({
      id: entry._id || `${entry.action}-${entry.createdAt}`,
      title: details.title,
      actor: getUserName(
        entry.performedBy,
        details.fallbackActor
      ),
      timestamp: entry.createdAt,
      message: entry.message || "",
    });
  });

  // 4. Fallback to informationRequests if an activity
  // was not already recorded in approval.history.
  (applicant.informationRequests || []).forEach((request) => {
    if (
      !hasMatchingHistoryEvent(
        "information_requested",
        request.requestedAt
      )
    ) {
      addHistory({
        id: `${request._id}-requested`,
        title: "More information requested",
        actor: getUserName(request.requestedBy, "Admin"),
        timestamp: request.requestedAt,
        message: request.message || "",
      });
    }

    if (
      request.status === "answered" &&
      !hasMatchingHistoryEvent(
        "information_submitted",
        request.respondedAt
      )
    ) {
      addHistory({
        id: `${request._id}-answered`,
        title: "Additional information provided",
        actor: "Applicant",
        timestamp: request.respondedAt,
        message: request.response || "",
      });
    }
  });

  // Oldest activity first.
  return history
    .sort((a, b) => a.sortDate - b.sortDate)
    .map(({ sortDate, ...entry }) => entry);
};

const getApplicantScope = async (user) => {
  const roles = user?.roles || [];

  // Admin and Executive can access every Class Set.
  if (roles.includes("admin") || roles.includes("executive")) {
    return {};
  }

  // Year Set Leaders can only access their own Class Set.
  if (roles.includes("yearSetLeader") && user.yearSetId) {
    const yearSet = await YearSet.findOne({
      _id: user.yearSetId,
      leaders: user._id,
    }).select("_id");

    if (!yearSet) {
      const error = new Error(
        "You are not authorised to access this Class Set's applicants."
      );
      error.statusCode = 403;
      throw error;
    }

    return {
      yearSetId: user.yearSetId,
    };
  }

  const error = new Error(
    "You do not have permission to access member verification."
  );
  error.statusCode = 403;
  throw error;
};

export const getVerificationApplicants = async (user) => {
  if (!user?._id) {
    const error = new Error("Authentication required.");
    error.statusCode = 401;
    throw error;
  }

  const scope = await getApplicantScope(user);

  const applicants = await User.find({
    ...scope,
    status: { $in: VERIFICATION_STATUSES },
  })
    .select(
      [
        "firstName",
        "lastName",
        "otherNames",
        "email",
        "phone",
        "alumniId",
        "status",
        "emailVerified",
        "emailVerification.verifiedAt",
        "yearSetId",
        "startYear",
        "country",
        "stateOrRegion",
        "recognitionNote",
        "registration.submittedAt",
        "informationRequests",
        "approval",
      ].join(" ")
    )
    .populate("yearSetId", "name year")
    .populate(
      "approval.history.performedBy",
      "firstName lastName otherNames"
    )
    .populate(
      "informationRequests.requestedBy",
      "firstName lastName otherNames"
    )
    .sort({
      "registration.submittedAt": -1,
      createdAt: -1,
    })
    .lean();

  const formattedApplicants = applicants.map((applicant) => {
    const statusInfo = mapApplicantStatus(applicant.status);

    const yearSet = applicant.yearSetId;

    const startYear = applicant.startYear;
    const graduationYear = yearSet?.year;

    const yearsAtSchool =
      startYear && graduationYear
        ? `${startYear} to ${graduationYear}`
        : "";

    return {
      id: applicant._id,
      name: [
        applicant.firstName,
        applicant.otherNames,
        applicant.lastName,
      ]
        .filter(Boolean)
        .join(" "),

      email: applicant.email,
      phone: applicant.phone || "",
      alumniId: applicant.alumniId || "",

      setName:
        yearSet?.name ||
        (graduationYear
          ? `Class of ${graduationYear}`
          : "Unknown Class Set"),

      yearSetId: yearSet?._id || null,

      status: statusInfo.status,
      statusLabel: statusInfo.statusLabel,

      submitted: formatDate(
        applicant.registration?.submittedAt
      ),

      yearsAtSchool,
      livesIn: applicant.country || "",
      country: applicant.country || "",
      stateOrRegion: applicant.stateOrRegion || "",

      recognitionNote: applicant.recognitionNote || "",

      emailVerified: applicant.emailVerified,

      informationRequests: applicant.informationRequests || [],
      approval: applicant.approval || {},

      // Complete application activity timeline.
      history: buildApplicantHistory(applicant),
    };
  });

  return {
    applicants: formattedApplicants,
    totalApplicants: formattedApplicants.length,
  };
};
