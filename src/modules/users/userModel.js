import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    userId: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["admin", "employee"], default: "employee" },
    designation: { type: String, default: "" },
    baseSalary: { type: Number, default: 0, min: 0 }
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
export default User;