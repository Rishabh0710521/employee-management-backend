import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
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
    status: {
      type: String,
      enum: ["present", "absent", "half-day", "leave"],
      required: true
    },
    checkIn: {
      type: String, // HH:mm (optional)
      default: ""
    },
    checkOut: {
      type: String, // HH:mm (optional)
      default: ""
    },
    note: {
      type: String,
      default: ""
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User"
    }
  },
  { timestamps: true }
);

// One attendance per employee per date
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

const Attendance = mongoose.model("Attendance", attendanceSchema);
export default Attendance;