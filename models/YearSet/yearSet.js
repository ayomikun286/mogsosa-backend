
import mongoose from "mongoose";

const yearSetSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },

    graduationYear: {
      type: Number,
      required: true,
      unique: true,
      min: 1900,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "inactive",
    },

    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },

    isRegistrationOpen: {
      type: Boolean,
      default: true,
    },

    leaders: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
  },
  { timestamps: true }
);

const YearSet = mongoose.model("YearSet", yearSetSchema);

export default YearSet;
