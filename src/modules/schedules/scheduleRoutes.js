import express from "express";
import Schedule from "./scheduleModel.js";
import User from "../users/userModel.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

/**
 * @route   POST /api/schedules
 * @desc    Create or update a schedule for an employee (admin only)
 */
router.post("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { employeeId, date, shift, location, note } = req.body;

    if (!employeeId || !date || !shift) {
      return res.status(400).json({ message: "employeeId, date and shift are required" });
    }

    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    // upsert: one schedule per employee per date
    const schedule = await Schedule.findOneAndUpdate(
      { employee: employeeId, date },
      {
        employee: employeeId,
        date,
        shift,
        location: location || "Farm",
        note: note || "",
        assignedBy: req.user._id
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    ).populate("employee", "name userId role");

    return res.status(200).json({
      message: "Schedule saved successfully",
      schedule
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save schedule",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/schedules/my
 * @desc    Get logged-in employee schedules
 */
router.get("/my", protect, async (req, res) => {
  try {
    const schedules = await Schedule.find({ employee: req.user._id })
      .sort({ date: 1 })
      .populate("assignedBy", "name userId");

    return res.status(200).json({
      count: schedules.length,
      schedules
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch schedules",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/schedules
 * @desc    Admin: get schedules (optional filters: employeeId, date)
 */
router.get("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { employeeId, date } = req.query;
    const filter = {};
    if (employeeId) filter.employee = employeeId;
    if (date) filter.date = date;

    const schedules = await Schedule.find(filter)
      .sort({ date: 1 })
      .populate("employee", "name userId role")
      .populate("assignedBy", "name userId");

    return res.status(200).json({
      count: schedules.length,
      schedules
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch schedules",
      error: error.message
    });
  }
});

/**
 * @route   DELETE /api/schedules/:id
 * @desc    Admin: delete a schedule by id
 */
router.delete("/:id", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const schedule = await Schedule.findByIdAndDelete(req.params.id);
    if (!schedule) {
      return res.status(404).json({ message: "Schedule not found" });
    }

    return res.status(200).json({ message: "Schedule deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete schedule",
      error: error.message
    });
  }
});

export default router;