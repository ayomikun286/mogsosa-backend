
import mongoose from "mongoose";

// Supporting documents and recording links
const eventResourceSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
        },

        type: {
            type: String,
            enum: ["agenda", "minutes", "recording", "other"],
            required: true,
        },

        sourceType: {
            type: String,
            enum: ["file", "external_link"],
            required: true,
        },

        url: {
            type: String,
            required: true,
            trim: true,
        },

        publicId: {
            type: String,
            default: "",
        },

        mimeType: {
            type: String,
            default: "",
        },

        size: {
            type: Number,
            default: 0,
            min: 0,
        },

        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 500,
        },

        status: {
            type: String,
            enum: ["pending_review", "approved", "rejected"],
            default: "pending_review",
        },

        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        reviewedAt: {
            type: Date,
            default: null,
        },

        reviewNote: {
            type: String,
            trim: true,
            default: "",
        },

        uploadedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { _id: true }
);

// Event programme
const eventProgrammeSchema = new mongoose.Schema(
    {
        time: {
            type: String,
            trim: true,
            default: "",
        },

        item: {
            type: String,
            required: true,
            trim: true,
        },
    },
    { _id: true }
);

// Main Event schema
const eventSchema = new mongoose.Schema(
    {
        // Basic event information
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 200,
        },

        slug: {
            type: String,
            trim: true,
            lowercase: true,
            unique: true,
            sparse: true,
        },

        subtitle: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        description: {
            type: String,
            required: true,
        },

        // Event category
        eventType: {
            type: String,
            enum: [
                "general_meeting",
                "executive_meeting",
                "quarterly_meeting",
                "agm",
                "webinar",
                "reunion",
                "social_gathering",
                "briefing",
                "other",
            ],
            required: true,
        },

        // Event format
        format: {
            type: String,
            enum: ["in_person", "virtual", "hybrid"],
            required: true,
        },

        // Date and time
        startAt: {
            type: Date,
            required: true,
        },

        endAt: {
            type: Date,
            required: true,
        },

        timezone: {
            type: String,
            default: "Africa/Lagos",
            trim: true,
        },

        // Physical venue
        venue: {
            name: {
                type: String,
                trim: true,
                default: "",
            },

            address: {
                type: String,
                trim: true,
                default: "",
            },
        },

        // Online meeting information
        onlineMeeting: {
            provider: {
                type: String,
                enum: [
                    "zoom",
                    "google_meet",
                    "microsoft_teams",
                    "other",
                    "",
                ],
                default: "",
            },

            joiningUrl: {
                type: String,
                trim: true,
                default: "",
            },

            instructions: {
                type: String,
                trim: true,
                default: "",
            },
        },

        // Intended audience
        audience: {
            type: String,
            enum: [
                "everyone",
                "verified_members",
                "class_set",
                "executive_only",
            ],
            required: true,
        },

        // Relevant Class Sets
        yearSetIds: {
            type: [{
                type: mongoose.Schema.Types.ObjectId,
                ref: "YearSet",
            }],
            default: [],
        },

        // Registration settings
        registrationEnabled: {
            type: Boolean,
            default: true,
        },

        capacity: {
            type: Number,
            min: 1,
            default: null,
        },

        registrationDeadline: {
            type: Date,
            default: null,
        },

        registrationNote: {
            type: String,
            trim: true,
            default: "",
        },

        // Event programme
        programme: {
            type: [eventProgrammeSchema],
            default: [],
        },

        programmeNote: {
            type: String,
            trim: true,
            default: "",
        },

        // Agenda, minutes, recordings and other resources
        resources: {
            type: [eventResourceSchema],
            default: [],
        },

        // Event review and publication workflow
        status: {
            type: String,
            enum: [
                "draft",
                "pending_pro_review",
                "published",
                "rejected",
                "cancelled",
                "archived",
            ],
            default: "draft",
        },

        author: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        authorRole: {
            type: String,
            enum: ["pro", "yearSetLeader", "executive"],
            required: true,
        },

        submittedAt: {
            type: Date,
            default: null,
        },

        reviewedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        reviewedAt: {
            type: Date,
            default: null,
        },

        reviewNote: {
            type: String,
            trim: true,
            default: "",
        },

        cancelledBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        cancelledAt: {
            type: Date,
            default: null,
        },

        cancellationReason: {
            type: String,
            trim: true,
            default: "",
        },

        // Publication metadata
        publicationStatus: {
            type: String,
            enum: ["not_scheduled", "published"],
            default: "not_scheduled",
        },

        publishedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        publishedAt: {
            type: Date,
            default: null,
        },
    },
    {
        timestamps: true,
    }
);

// Validation
eventSchema.pre("validate", function () {
    // End time must be after start time
    if (
        this.startAt &&
        this.endAt &&
        this.endAt <= this.startAt
    ) {
        this.invalidate(
            "endAt",
            "Event end time must be after its start time."
        );
    }

    // Class Set audience requires at least one Class Set
    if (
        this.audience === "class_set" &&
        (!this.yearSetIds || this.yearSetIds.length === 0)
    ) {
        this.invalidate(
            "yearSetIds",
            "At least one Class Set must be selected for this audience."
        );
    }

    // Other audiences should not carry Class Set restrictions
    if (
        this.audience !== "class_set" &&
        this.yearSetIds?.length > 0
    ) {
        this.invalidate(
            "yearSetIds",
            "Class Sets can only be selected for Class Set events."
        );
    }

    // Physical venue is required for in-person and hybrid events
    if (
        ["in_person", "hybrid"].includes(this.format) &&
        !this.venue?.name &&
        !this.venue?.address
    ) {
        this.invalidate(
            "venue",
            "A physical venue is required for in-person and hybrid events."
        );
    }

    // Online meeting link is required before publication
    if (
        ["virtual", "hybrid"].includes(this.format) &&
        this.status === "published" &&
        !this.onlineMeeting?.joiningUrl
    ) {
        this.invalidate(
            "onlineMeeting.joiningUrl",
            "An online meeting link is required before publishing this event."
        );
    }

    // Published events must have published publication status
    if (
        this.status === "published" &&
        this.publicationStatus !== "published"
    ) {
        this.invalidate(
            "publicationStatus",
            "A published event must have published publication status."
        );
    }
});

// Indexes
eventSchema.index({ status: 1, publicationStatus: 1 });
eventSchema.index({ audience: 1, status: 1 });
eventSchema.index({ yearSetIds: 1, status: 1 });
eventSchema.index({ eventType: 1 });
eventSchema.index({ format: 1 });
eventSchema.index({ startAt: 1 });
eventSchema.index({ endAt: 1 });
eventSchema.index({ author: 1, status: 1 });
eventSchema.index({ "resources.status": 1 });

const Event =
    mongoose.models.Event ||
    mongoose.model("Event", eventSchema);

export default Event;
