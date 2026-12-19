
import mongoose from "mongoose";

const announcementDocumentSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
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
    },
    { _id: false }
);

const announcementSchema = new mongoose.Schema(
    {
        // Basic content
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

        summary: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
        },

        content: {
            type: String,
            required: true,
        },

        // Announcement category
        category: {
            type: String,
            enum: [
                "general_news",
                "class_set_updates",
                "meetings_events",
                "welfare_information",
                "school_development",
                "heritage_history",
            ],
            required: true,
        },

        // Announcement priority
        priority: {
            type: String,
            enum: ["general", "urgent", "important"],
            default: "general",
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

        // Relevant Class Sets, when audience is class_set
        yearSetIds: {
            type: [{
                type: mongoose.Schema.Types.ObjectId,
                ref: "YearSet",
            }],
            default: [],
        },

        // Allow a Class Set announcement to appear
        // on its public Class Set page.
        publishToPublicPage: {
            type: Boolean,
            default: false,
        },

        // Featured image
        image: {
            url: {
                type: String,
                default: "",
            },

            publicId: {
                type: String,
                default: "",
            },
        },

        // Supporting documents
        documents: {
            type: [announcementDocumentSchema],
            default: [],
        },

        // Review workflow
        status: {
            type: String,
            enum: [
                "draft",
                "pending_pro_review",
                "pending_executive_review",
                "changes_requested",
                "approved",
                "published",
                "rejected",
                "archived",
            ],
            default: "draft",
        },


        executiveReview: {
            reviewedBy: {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
                default: null,
            },
            reviewedAt: {
                type: Date,
                default: null,
            },
            note: {
                type: String,
                default: "",
            },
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

        requiresExecutiveReview: {
            type: Boolean,
            default: false,
        },

        // Publication and scheduling
        publicationStatus: {
            type: String,
            enum: [
                "not_scheduled",
                "scheduled",
                "published",
            ],
            default: "not_scheduled",
        },

        scheduledPublishAt: {
            type: Date,
            default: null,
        },

        scheduledBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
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

// Validate Class Set audience requirements

// Validate Class Set audience requirements
announcementSchema.pre("validate", function () {
    if (
        this.audience === "class_set" &&
        (!this.yearSetIds || this.yearSetIds.length === 0)
    ) {
        this.invalidate(
            "yearSetIds",
            "At least one Class Set must be selected for this audience."
        );
    }

    if (
        this.audience !== "class_set" &&
        this.publishToPublicPage
    ) {
        this.invalidate(
            "publishToPublicPage",
            "Public Class Set page visibility is only available for Class Set announcements."
        );
    }

    if (
        this.publicationStatus === "scheduled" &&
        !this.scheduledPublishAt
    ) {
        this.invalidate(
            "scheduledPublishAt",
            "A publication date is required for scheduled announcements."
        );
    }

    if (
        this.publicationStatus === "scheduled" &&
        this.status !== "approved"
    ) {
        this.invalidate(
            "status",
            "Only approved announcements can be scheduled for publication."
        );
    }

    if (
        this.publicationStatus === "published" &&
        this.status !== "published"
    ) {
        this.invalidate(
            "status",
            "A published announcement must have published status."
        );
    }
});

// Useful indexes for retrieving announcements
announcementSchema.index({ status: 1, publicationStatus: 1 });
announcementSchema.index({ audience: 1, status: 1 });
announcementSchema.index({ yearSetIds: 1, status: 1 });
announcementSchema.index({ category: 1 });
announcementSchema.index({ priority: 1 });
announcementSchema.index({ scheduledPublishAt: 1 });

const Announcement =
    mongoose.models.Announcement ||
    mongoose.model("Announcement", announcementSchema);

export default Announcement;

