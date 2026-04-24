import mongoose from "mongoose";

const scheduleSchema = new mongoose.Schema(
  {
    employee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true
    },
    shift: {
      type: String,
      enum: ["morning", "evening", "night", "off"],
      required: true
    },
    location: {
      type: String,
      default: "Farm"
    },
    note: {
      type: String,
      default: ""
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

// One employee can have only one schedule per date
scheduleSchema.index({ employee: 1, date: 1 }, { unique: true });

const Schedule = mongoose.model("Schedule", scheduleSchema);
export default Schedule;