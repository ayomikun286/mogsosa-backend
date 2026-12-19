
import mongoose from "mongoose";

const { Schema } = mongoose;

// Additional information request
const informationRequestSchema = new Schema(
  {
    requestedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
    },

    response: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["pending", "answered"],
      default: "pending",
    },

    requestedAt: {
      type: Date,
      default: Date.now,
    },

    respondedAt: {
      type: Date,
      default: null,
    },
  }
);

// Approval history
const approvalHistorySchema = new Schema(
  {
    action: {
      type: String,
      enum: [
        "approved",
        "information_requested",
        "information_submitted",
        "rejected",
      ],
      required: true,
    },

    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    message: {
      type: String,
      trim: true,
      default: "",
    },

    createdAt: {
      type: Date,
      default: Date.now,
    },
  }
);

const userSchema = new Schema(
  {
    // Personal information
    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    lastName: {
      type: String,
      required: true,
      trim: true,
    },

    otherNames: {
      type: String,
      trim: true,
      default: "",
    },

    // Year Set information
    yearSetId: {
      type: Schema.Types.ObjectId,
      ref: "YearSet",
      required: true,
    },

    startYear: {
      type: Number,
      default: null,
    },

    recognitionNote: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    // Contact information
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    // Alumni identification
    // Alumni identification
    alumniId: {
      type: String,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    country: {
      type: String,
      required: true,
      trim: true,
    },

    stateOrRegion: {
      type: String,
      trim: true,
      default: "",
    },

    profession: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    bio: {
      type: String,
      trim: true,
      maxlength: 400,
      default: "",
    },

    preferredContact: {
      type: String,
      trim: true,
      default: "",
    },

    // Authentication
    password: {
      type: String,
      required: true,
      minlength: 10,
      select: false,
    },


    loginAttempts: {
      type: Number,
      default: 0,
    },

    lockUntil: {
      type: Date,
      default: null,
    },

    directoryVisibility: {
      listedInDirectory: {
        type: Boolean,
        default: true,
      },
      townAndCountry: {
        type: String,
        enum: ["all", "set", "me"],
        default: "all",
      },
      profession: {
        type: String,
        enum: ["all", "set", "me"],
        default: "all",
      },
      shortBio: {
        type: String,
        enum: ["all", "set", "me"],
        default: "set",
      },
    },

    // Password reset
    passwordReset: {
      tokenHash: {
        type: String,
        default: null,
        select: false,
      },

      expiresAt: {
        type: Date,
        default: null,
      },

      requestedAt: {
        type: Date,
        default: null,
      },
    },



    // User roles
    roles: {
      type: [
        {
          type: String,
          enum: [
            "member",
            "admin",
            "executive",
            "yearSetLeader",
            "forumModerator",
            "secretary",
            "treasurer",
            "pro"
          ],
        },
      ],
      default: ["member"],
    },

    // Email verification
    emailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerification: {
      tokenHash: {
        type: String,
        default: null,
        select: false,
      },

      expiresAt: {
        type: Date,
        default: null,
      },

      sentAt: {
        type: Date,
        default: null,
      },

      verifiedAt: {
        type: Date,
        default: null,
      },
    },

    // Account and application status
    status: {
      type: String,
      enum: [
        "pending_email_verification",
        "pending_approval",
        "more_information_requested",
        "rejected",
        "active",
        "suspended"
      ],
      default: "pending_email_verification",
    },

    // Registration timestamps
    registration: {
      submittedAt: {
        type: Date,
        default: Date.now,
      },

      approvedAt: {
        type: Date,
        default: null,
      },

      rejectedAt: {
        type: Date,
        default: null,
      },
    },

    // Account suspension
suspension: {
  reason: {
    type: String,
    trim: true,
    default: "",
  },

  suspendedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },

  suspendedAt: {
    type: Date,
    default: null,
  },

  reactivatedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null,
  },

  reactivatedAt: {
    type: Date,
    default: null,
  },
},

    // Approval information
    approval: {
      reviewedBy: {
        type: Schema.Types.ObjectId,
        ref: "User",
        default: null,
      },

      reviewedAt: {
        type: Date,
        default: null,
      },

      rejectionReason: {
        type: String,
        trim: true,
        default: "",
      },

      history: {
        type: [approvalHistorySchema],
        default: [],
      },
    },

    // Requests for additional information
    informationRequests: {
      type: [informationRequestSchema],
      default: [],
    },

    // Privacy consent
    privacyConsent: {
      accepted: {
        type: Boolean,
        required: true,
        default: false,
      },

      acceptedAt: {
        type: Date,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index(
  { alumniId: 1 },
  {
    unique: true,
    partialFilterExpression: {
      alumniId: { $type: "string" },
    },
  }
);

const User = mongoose.model("User", userSchema);

export default User;
