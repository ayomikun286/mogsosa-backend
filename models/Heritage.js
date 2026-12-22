
import mongoose from "mongoose";

const heritageImageSchema = new mongoose.Schema(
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

const heritageSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Heritage title is required."],
      trim: true,
      maxlength: 150,
    },

    description: {
      type: String,
      trim: true,
      default: "",
      maxlength: 3000,
    },

    collectionType: {
      type: String,
      required: [true, "Heritage collection is required."],
      enum: [
        "class-photographs",
        "school-life",
        "sports-and-competitions",
        "documents",
        "teachers-and-staff",
        "memories",
      ],
      index: true,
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
      type: [heritageImageSchema],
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

    badgeLabel: {
      type: String,
      trim: true,
      default: "",
      maxlength: 100,
    },

    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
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

heritageSchema.index({ title: "text", description: "text" });
heritageSchema.index({ status: 1, createdAt: -1 });
heritageSchema.index({ collectionType: 1, status: 1 });

const Heritage = mongoose.model("Heritage", heritageSchema);

export default Heritage;
