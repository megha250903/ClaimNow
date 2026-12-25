import mongoose from "mongoose";

export const CLAIM_CATEGORIES = ["Travel", "Meals"];
export const CLAIM_STATUSES = ["Pending", "Approved", "Rejected"];

const historyEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: CLAIM_STATUSES,
      required: true,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    actorName: {
      type: String,
      required: true,
      trim: true,
    },
    actorRole: {
      type: String,
      enum: ["employee", "finance"],
      required: true,
    },
    note: {
      type: String,
      trim: true,
      default: "",
      maxlength: 500,
    },
    timestamp: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    claimCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    employeeName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: CLAIM_CATEGORIES,
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: "Amount must be greater than 0.",
      },
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: CLAIM_STATUSES,
      required: true,
      default: "Pending",
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: null,
      maxlength: 500,
    },
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    decidedAt: {
      type: Date,
      default: null,
    },
    history: {
      type: [historyEntrySchema],
      default: [],
    },
  },
  { timestamps: true }
);

claimSchema.index({ employeeId: 1, createdAt: -1 });
claimSchema.index({ status: 1, createdAt: -1 });

claimSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    claimCode: this.claimCode,
    employeeId: this.employeeId.toString(),
    employeeName: this.employeeName,
    category: this.category,
    amount: this.amount,
    purpose: this.purpose,
    status: this.status,
    rejectionReason: this.rejectionReason,
    decidedBy: this.decidedBy ? this.decidedBy.toString() : null,
    decidedAt: this.decidedAt,
    history: (this.history || []).map((entry) => ({
      status: entry.status,
      actorId: entry.actorId.toString(),
      actorName: entry.actorName,
      actorRole: entry.actorRole,
      note: entry.note,
      timestamp: entry.timestamp,
    })),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Claim = mongoose.model("Claim", claimSchema);
