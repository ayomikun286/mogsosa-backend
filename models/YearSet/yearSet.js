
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

    representativeName: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

const YearSet = mongoose.model("YearSet", yearSetSchema);

export default YearSet;
