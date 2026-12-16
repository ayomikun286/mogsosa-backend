
import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
  {
    // User who performed the action.
    // Null is allowed for automated/system activities.
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Example: member.approved, payment.recorded
    action: {
      type: String,
      required: true,
      trim: true,
    },

    // Example: User, Payment, YearSet
    resource: {
      type: String,
      required: true,
      trim: true,
    },

    // ID of the affected record.
    resourceId: {
      type: String,
      trim: true,
      default: null,
    },

    // Member affected by the action, where applicable.
    targetUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Additional information about the activity.
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },

    ipAddress: {
      type: String,
      trim: true,
      default: "",
    },

    userAgent: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

// Indexes for efficient audit-log searches.
auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ targetUser: 1, createdAt: -1 });
auditLogSchema.index({
  resource: 1,
  resourceId: 1,
  createdAt: -1,
});
auditLogSchema.index({ action: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
