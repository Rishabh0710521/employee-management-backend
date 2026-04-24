import mongoose from "mongoose";

const workAssignmentSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    dateKey: {
      // Store day in YYYY-MM-DD format for easy daily query
      type: String,
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    siteName: {
      type: String,
      default: "",
      trim: true,
    },
    siteLat: {
      type: Number,
      default: null,
    },
    siteLng: {
      type: Number,
      default: null,
    },
    status: {
      type: String,
      enum: ["ASSIGNED", "STARTED", "COMPLETED"],
      default: "ASSIGNED",
      index: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

// One employee can have only one assignment per day
workAssignmentSchema.index({ employee: 1, dateKey: 1 }, { unique: true });

const WorkAssignment = mongoose.model("WorkAssignment", workAssignmentSchema);
export default WorkAssignment;