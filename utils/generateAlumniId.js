
import AlumniCounter from "../models/AlumniCounter.js";

const ALUMNI_PREFIX = "MGS";

export const generateAlumniId = async (graduationYear) => {
  const year = Number(graduationYear);

  if (
    !Number.isInteger(year) ||
    year < 1900 ||
    year > new Date().getFullYear()
  ) {
    throw new Error("Invalid graduation year.");
  }

  let counter;

  try {
    counter = await AlumniCounter.findOneAndUpdate(
      { graduationYear: year },
      { $inc: { sequence: 1 } },
      {
        new: true,
        upsert: true,
        setDefaultsOnInsert: true,
      }
    );
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    // Another request created the counter first.
    // Retry without upsert so we only increment the existing counter.
    counter = await AlumniCounter.findOneAndUpdate(
      { graduationYear: year },
      { $inc: { sequence: 1 } },
      { new: true }
    );

    if (!counter) {
      throw new Error("Unable to generate Alumni ID. Please try again.");
    }
  }

  const sequence = String(counter.sequence).padStart(5, "0");

  return `${ALUMNI_PREFIX}-${year}-${sequence}`;
};
