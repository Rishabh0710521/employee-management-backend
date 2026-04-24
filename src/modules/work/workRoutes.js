import express from "express";
import WorkAssignment from "./workAssignmentModel.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

const getDateKey = (d = new Date()) => {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * @route POST /api/work/assign
 * @desc  Admin assigns (or re-assigns) work for an employee for a day
 */
router.post("/assign", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const adminId = req.user?._id || req.user?.id;
    const {
      employeeId,
      title,
      siteName = "",
      siteLat = null,
      siteLng = null,
      dateKey, // optional; default today
    } = req.body;

    if (!employeeId || !title) {
      return res.status(400).json({ message: "employeeId and title are required" });
    }

    const finalDateKey = dateKey || getDateKey();

    const doc = await WorkAssignment.findOneAndUpdate(
      { employee: employeeId, dateKey: finalDateKey },
      {
        employee: employeeId,
        dateKey: finalDateKey,
        title,
        siteName,
        siteLat,
        siteLng,
        assignedBy: adminId,
        status: "ASSIGNED",
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    )
      .populate("employee", "name userId email role")
      .populate("assignedBy", "name userId email role");

    return res.status(200).json({
      message: "Work assigned successfully",
      assignment: doc,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to assign work",
      error: e.message,
    });
  }
});

/**
 * @route GET /api/work/today
 * @desc  Admin gets all assignments for today (or by dateKey)
 */
router.get("/today", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const dateKey = req.query.dateKey || getDateKey();

    const data = await WorkAssignment.find({ dateKey })
      .populate("employee", "name userId email role")
      .populate("assignedBy", "name userId email role")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      dateKey,
      count: data.length,
      data,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to fetch assignments",
      error: e.message,
    });
  }
});

/**
 * @route PATCH /api/work/:id/status
 * @desc  Update assignment status (admin for now)
 */
router.patch("/:id/status", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["ASSIGNED", "STARTED", "COMPLETED"].includes(status)) {
      return res.status(400).json({
        message: "Invalid status. Use ASSIGNED | STARTED | COMPLETED",
      });
    }

    const doc = await WorkAssignment.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    )
      .populate("employee", "name userId email role")
      .populate("assignedBy", "name userId email role");

    if (!doc) {
      return res.status(404).json({ message: "Assignment not found" });
    }

    return res.status(200).json({
      message: "Assignment status updated",
      assignment: doc,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to update assignment status",
      error: e.message,
    });
  }
});

export default router;