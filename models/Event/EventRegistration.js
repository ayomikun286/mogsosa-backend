
import mongoose from "mongoose";

const eventRegistrationSchema = new mongoose.Schema(
    {
        event: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Event",
            required: true,
        },

        member: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        // Registration status
        status: {
            type: String,
            enum: ["registered", "cancelled"],
            default: "registered",
        },

        // Actual attendance status
        attendanceStatus: {
            type: String,
            enum: ["pending", "attended", "no_show"],
            default: "pending",
        },

        registeredAt: {
            type: Date,
            default: Date.now,
        },

        cancelledAt: {
            type: Date,
            default: null,
        },

        attendanceMarkedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },

        attendanceMarkedAt: {
            type: Date,
            default: null,
        },

        attendanceNote: {
            type: String,
            trim: true,
            default: "",
        },
    },
    {
        timestamps: true,
    }
);

// Prevent duplicate registrations for the same event and member
eventRegistrationSchema.index(
    { event: 1, member: 1 },
    { unique: true }
);

// Useful indexes
eventRegistrationSchema.index({ event: 1, status: 1 });
eventRegistrationSchema.index({ member: 1, status: 1 });
eventRegistrationSchema.index({ event: 1, attendanceStatus: 1 });

const EventRegistration =
    mongoose.models.EventRegistration ||
    mongoose.model("EventRegistration", eventRegistrationSchema);

export default EventRegistration;
