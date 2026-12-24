
import mongoose from "mongoose";

const documentFileSchema = new mongoose.Schema(
    {
        url: {
            type: String,
            required: true,
        },

        publicId: {
            type: String,
            required: true,
        },

        originalName: {
            type: String,
            required: true,
            trim: true,
        },

        format: {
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
        },
    },
    { _id: false }
);

const documentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, "Document title is required."],
            trim: true,
            maxlength: 150,
        },

        description: {
            type: String,
            trim: true,
            default: "",
            maxlength: 2000,
        },

        category: {
            type: String,
            required: [true, "Document category is required."],
            enum: [
                "constitution_governance",
                "policies",
                "guides_handbooks",
                "financial_reports",
                "forms_templates",
            ],
        },

        file: {
            type: documentFileSchema,
            required: [true, "Document file is required."],
        },

        status: {
            type: String,
            enum: ["draft", "published", "archived"],
            default: "draft",
            index: true,
        },
        uploadedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
    },
    {
        timestamps: true,
    }
);

documentSchema.index({ title: "text", description: "text" });
documentSchema.index({ status: 1, createdAt: -1 });
documentSchema.index({ category: 1, status: 1 });

const Document = mongoose.model("Document", documentSchema);

export default Document;
