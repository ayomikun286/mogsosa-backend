
import mongoose from "mongoose";

const alumniCounterSchema = new mongoose.Schema(
  {
    graduationYear: {
      type: Number,
      required: true,
    },
    sequence: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// Only one counter document per graduation year.
alumniCounterSchema.index(
  { graduationYear: 1 },
  { unique: true }
);

const AlumniCounter = mongoose.model(
  "AlumniCounter",
  alumniCounterSchema
);

export default AlumniCounter;
