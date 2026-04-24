import express from "express";
import mongoose from "mongoose";
import Attendance from "./attendanceModel.js";
import User from "../users/userModel.js";
import WorkAssignment from "../work/workAssignmentModel.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

const buildEmployeeMatch = (userIdRaw) => {
  const uid = String(userIdRaw);
  const or = [{ employee: uid }];
  if (mongoose.Types.ObjectId.isValid(uid)) {
    or.push({ employee: new mongoose.Types.ObjectId(uid) });
  }
  return { $or: or };
};

const getDateKey = (d = new Date()) => {
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

/**
 * @route   POST /api/attendance
 * @desc    Admin marks/updates attendance for an employee
 */
router.post("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { employeeId, date, status, checkIn, checkOut, note } = req.body;
    const authUserId = req.user?._id || req.user?.id;

    if (!employeeId || !date || !status) {
      return res.status(400).json({
        message: "employeeId, date and status are required"
      });
    }

    if (!authUserId) {
      return res.status(401).json({
        message: "Unauthorized: user id missing in token"
      });
    }

    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const day = String(date).slice(0, 10);

    // Block future attendance
    const markedDayStart = new Date(`${day}T00:00:00`);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (markedDayStart > today) {
      return res.status(400).json({ message: "Future attendance not allowed" });
    }

    const dayStart = new Date(`${day}T00:00:00`);
    const dayEnd = new Date(`${day}T23:59:59.999`);

    const attendance = await Attendance.findOneAndUpdate(
      {
        employee: employeeId,
        date: { $gte: dayStart, $lte: dayEnd }
      },
      {
        employee: employeeId,
        date: dayStart,
        status,
        checkIn: checkIn || "",
        checkOut: checkOut || "",
        note: note || "",
        markedBy: authUserId
      },
      { returnDocument: "after", upsert: true, setDefaultsOnInsert: true }
    )
      .populate("employee", "name userId role")
      .populate("markedBy", "name userId");

    return res.status(200).json({
      message: "Attendance saved successfully",
      attendance
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save attendance",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/attendance/my
 * @desc    Employee gets own attendance (supports filters: from, to, status)
 */
router.get("/my", protect, async (req, res) => {
  try {
    const userIdRaw = req.user?._id || req.user?.id;
    if (!userIdRaw) return res.status(401).json({ message: "Unauthorized" });

    const { from, to, status } = req.query;
    const filter = { ...buildEmployeeMatch(userIdRaw) };

    if (status) filter.status = status;

    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(`${String(from).slice(0, 10)}T00:00:00`);
      if (to) filter.date.$lte = new Date(`${String(to).slice(0, 10)}T23:59:59.999`);
    }

    const attendance = await Attendance.find(filter)
      .sort({ date: -1 })
      .populate("markedBy", "name userId");

    return res.status(200).json({
      count: attendance.length,
      attendance
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch attendance",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/attendance/my/summary
 * @desc    Employee yearly month-wise attendance summary
 * @query   year=2026 (optional)
 */
router.get("/my/summary", protect, async (req, res) => {
  try {
    const userIdRaw = req.user?._id || req.user?.id;
    if (!userIdRaw) return res.status(401).json({ message: "Unauthorized" });

    const year = Number(req.query.year) || new Date().getFullYear();

    const attendance = await Attendance.find({
      ...buildEmployeeMatch(userIdRaw)
    }).select("date status");

    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      present: 0,
      absent: 0,
      totalMarked: 0
    }));

    for (const row of attendance) {
      const d = new Date(row.date);
      if (Number.isNaN(d.getTime())) continue;
      if (d.getFullYear() !== year) continue;

      const m = d.getMonth() + 1;
      const st = String(row.status || "").trim().toLowerCase();

      if (st === "present") months[m - 1].present += 1;
      else if (st === "absent") months[m - 1].absent += 1;

      months[m - 1].totalMarked += 1;
    }

    return res.status(200).json({ year, months });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch attendance summary",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/attendance/my/list
 * @desc    Employee gets day-wise attendance by month/year
 * @query   year=2026&month=4
 */
router.get("/my/list", protect, async (req, res) => {
  try {
    const userIdRaw = req.user?._id || req.user?.id;
    if (!userIdRaw) return res.status(401).json({ message: "Unauthorized" });

    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const month = Number(req.query.month) || now.getMonth() + 1;

    const attendance = await Attendance.find({
      ...buildEmployeeMatch(userIdRaw)
    })
      .sort({ date: 1 })
      .select("date status checkIn checkOut note");

    const records = attendance.filter((r) => {
      const d = new Date(r.date);
      if (Number.isNaN(d.getTime())) return false;
      return d.getFullYear() === year && d.getMonth() + 1 === month;
    });

    return res.status(200).json({
      year,
      month,
      count: records.length,
      records
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch monthly attendance list",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/attendance/admin/employee-status
 * @desc    Admin gets all employees with attendance + work assignment status for a date
 * @query   date=YYYY-MM-DD (optional, default today)
 */
router.get("/admin/employee-status", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const dateStr =
      req.query.date?.toString().slice(0, 10) ||
      new Date().toISOString().slice(0, 10);

    const startOfDay = new Date(`${dateStr}T00:00:00`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999`);

    const employees = await User.find({ role: "employee" }).select("name userId email role");

    const dayAttendance = await Attendance.find({
      date: { $gte: startOfDay, $lte: endOfDay }
    })
      .populate("employee", "name userId email role")
      .populate("markedBy", "name userId");

    const attendanceMap = new Map(
      dayAttendance.map((a) => [String(a.employee?._id || a.employee), a])
    );

    const assignmentDateKey = dateStr || getDateKey();
    const dayAssignments = await WorkAssignment.find({ dateKey: assignmentDateKey })
      .populate("employee", "name userId email role")
      .populate("assignedBy", "name userId");

    const assignmentMap = new Map(
      dayAssignments.map((a) => [String(a.employee?._id || a.employee), a])
    );

    const data = employees.map((emp) => {
      const record = attendanceMap.get(String(emp._id));
      const assignment = assignmentMap.get(String(emp._id)) || null;

      const attendanceObj = record
        ? {
            _id: record._id,
            status: record.status,
            checkIn: record.checkIn,
            checkOut: record.checkOut,
            note: record.note,
            date: record.date,
            markedBy: record.markedBy
          }
        : {
            status: "not_marked",
            checkIn: "",
            checkOut: "",
            note: "",
            date: dateStr,
            markedBy: null
          };

      const normalizedAttendance = String(attendanceObj.status || "").toLowerCase();

      let workStatus = "NO_WORK_ASSIGNED";
      if (normalizedAttendance === "absent" || normalizedAttendance === "not_marked") {
        workStatus = "ABSENT";
      } else if (assignment) {
        workStatus = "ASSIGNED";
      }

      return {
        employee: emp,
        attendance: attendanceObj,
        assignment: assignment
          ? {
              _id: assignment._id,
              title: assignment.title,
              siteName: assignment.siteName,
              siteLat: assignment.siteLat,
              siteLng: assignment.siteLng,
              status: assignment.status,
              dateKey: assignment.dateKey,
              assignedBy: assignment.assignedBy
            }
          : null,
        workStatus
      };
    });

    return res.status(200).json({
      date: dateStr,
      totalEmployees: employees.length,
      markedCount: dayAttendance.length,
      assignedCount: dayAssignments.length,
      data
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch employee attendance status",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/attendance
 * @desc    Admin gets all attendance (optional filters: employeeId, date, status)
 */
router.get("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { employeeId, date, status } = req.query;
    const filter = {};

    if (employeeId) filter.employee = employeeId;
    if (status) filter.status = status;

    if (date) {
      const d = String(date).slice(0, 10);
      filter.date = {
        $gte: new Date(`${d}T00:00:00`),
        $lte: new Date(`${d}T23:59:59.999`)
      };
    }

    const attendance = await Attendance.find(filter)
      .sort({ date: -1 })
      .populate("employee", "name userId role")
      .populate("markedBy", "name userId");

    return res.status(200).json({
      count: attendance.length,
      attendance
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch attendance",
      error: error.message
    });
  }
});

/**
 * @route   DELETE /api/attendance/:id
 * @desc    Admin deletes one attendance record
 */
router.delete("/:id", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const doc = await Attendance.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: "Attendance record not found" });

    return res.status(200).json({ message: "Attendance deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete attendance",
      error: error.message
    });
  }
});

export default router;