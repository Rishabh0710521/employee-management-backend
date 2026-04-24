import express from "express";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";
import User from "../users/userModel.js";
import Attendance from "../attendance/attendanceModel.js";
import Payroll from "../payroll/payrollModel.js";
import Schedule from "../schedules/scheduleModel.js";

const router = express.Router();

/**
 * @route GET /api/dashboard/admin
 * @desc  Admin dashboard stats
 */
router.get("/admin", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const totalEmployees = await User.countDocuments({ role: "employee" });

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const currentMonth = now.toISOString().slice(0, 7);

    const startOfDay = new Date(`${todayStr}T00:00:00`);
    const endOfDay = new Date(`${todayStr}T23:59:59.999`);

    const todayAttendance = await Attendance.countDocuments({
      date: { $gte: startOfDay, $lte: endOfDay }
    });

    const presentToday = await Attendance.countDocuments({
      date: { $gte: startOfDay, $lte: endOfDay },
      status: "present"
    });

    const absentToday = await Attendance.countDocuments({
      date: { $gte: startOfDay, $lte: endOfDay },
      status: "absent"
    });

    const todaySchedules = await Schedule.countDocuments({
      date: { $gte: startOfDay, $lte: endOfDay }
    });

    const monthlyPayrollDocs = await Payroll.find({ month: currentMonth });
    const totalMonthlyPayout = monthlyPayrollDocs.reduce(
      (sum, p) => sum + (p.netSalary || 0),
      0
    );
    const paidCount = monthlyPayrollDocs.filter((p) => p.paymentStatus === "paid").length;
    const pendingCount = monthlyPayrollDocs.filter((p) => p.paymentStatus === "pending").length;

    return res.status(200).json({
      date: todayStr,
      month: currentMonth,
      users: { totalUsers, totalEmployees },
      attendance: {
        totalMarkedToday: todayAttendance,
        presentToday,
        absentToday
      },
      schedules: { todaySchedules },
      payroll: {
        recordsThisMonth: monthlyPayrollDocs.length,
        totalMonthlyPayout,
        paidCount,
        pendingCount
      }
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to load admin dashboard",
      error: error.message
    });
  }
});

/**
 * @route GET /api/dashboard/employee
 * @desc  Employee dashboard (self stats)
 */
router.get("/employee", protect, async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    if (!userId) {
      return res.status(401).json({
        message: "Unauthorized: user id missing in token"
      });
    }

    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const currentMonth = now.toISOString().slice(0, 7);

    const startOfDay = new Date(`${todayStr}T00:00:00`);
    const endOfDay = new Date(`${todayStr}T23:59:59.999`);

    const myTodaySchedule = await Schedule.findOne({
      employee: userId,
      date: { $gte: startOfDay, $lte: endOfDay }
    });

    const myTodayAttendance = await Attendance.findOne({
      employee: userId,
      date: { $gte: startOfDay, $lte: endOfDay }
    });

    const myCurrentMonthPayroll = await Payroll.findOne({
      employee: userId,
      month: currentMonth
    });

    const myAttendanceCount = await Attendance.countDocuments({ employee: userId });
    const myPresentCount = await Attendance.countDocuments({ employee: userId, status: "present" });
    const myAbsentCount = await Attendance.countDocuments({ employee: userId, status: "absent" });

    return res.status(200).json({
      date: todayStr,
      month: currentMonth,
      schedule: myTodaySchedule,
      attendanceToday: myTodayAttendance,
      payrollThisMonth: myCurrentMonthPayroll,
      attendanceSummary: {
        totalRecords: myAttendanceCount,
        present: myPresentCount,
        absent: myAbsentCount
      }
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to load employee dashboard",
      error: error.message
    });
  }
});

export default router;