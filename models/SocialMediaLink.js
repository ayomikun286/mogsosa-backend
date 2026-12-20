
import mongoose from "mongoose";

const socialMediaLinkSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },

        structureType: {
            type: String,
            enum: ["national", "subNational", "yearSet"],
            required: true,
        },

        yearSet: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "YearSet",
            default: null,
        },

        platform: {
            type: String,
            enum: [
                "facebook",
                "instagram",
                "whatsapp",
                "youtube",
                "telegram",
                "tiktok",
                "x",
                "linkedin",
                "other",
            ],
            required: true,
        },

        url: {
            type: String,
            required: true,
            trim: true,
        },

        description: {
            type: String,
            trim: true,
            maxlength: 300,
            default: "",
        },

        status: {
            type: String,
            enum: ["pending", "approved", "rejected"],
            default: "pending",
            index: true,
        },

        pendingChanges: {
            type: {
                name: String,
                url: String,
                description: String,
                platform: String,
            },
            default: null,
        },
        createdBy: {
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

        rejectionReason: {
            type: String,
            trim: true,
            default: "",
        },
    },
    { timestamps: true }
);

socialMediaLinkSchema.index({
    structureType: 1,
    status: 1,
});

socialMediaLinkSchema.index({
    yearSet: 1,
    platform: 1,
});

const SocialMediaLink = mongoose.model(
    "SocialMediaLink",
    socialMediaLinkSchema
);

export default SocialMediaLink;
