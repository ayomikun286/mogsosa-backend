
import mongoose from "mongoose";

const mediaImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
    },
    publicId: {
      type: String,
      required: true,
    },
    format: {
      type: String,
      default: "",
    },
    size: {
      type: Number,
      default: 0,
    },
  },
  { _id: true }
);

const mediaSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Media title is required."],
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
      required: true,
      enum: [
        "Photograph",
        "Document",
        "Historical record",
        "Milestone",
        "Other",
      ],
    },

    dateLabel: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },

    source: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    images: {
      type: [mediaImageSchema],
      default: [],
    },

    document: {
      url: {
        type: String,
        default: "",
      },
      publicId: {
        type: String,
        default: "",
      },
      originalName: {
        type: String,
        default: "",
      },
      format: {
        type: String,
        default: "",
      },
      size: {
        type: Number,
        default: 0,
      },
    },

    copyright: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    badgeLabel: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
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

    rejectionReason: {
      type: String,
      trim: true,
      default: "",
      maxlength: 1000,
    },
  },
  {
    timestamps: true,
  }
);

mediaSchema.index({ title: "text", description: "text" });
mediaSchema.index({ status: 1, createdAt: -1 });
mediaSchema.index({ category: 1, status: 1 });

const Media = mongoose.model("Media", mediaSchema);

export default Media;
