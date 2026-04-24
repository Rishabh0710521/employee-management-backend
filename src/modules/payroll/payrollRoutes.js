import express from "express";
import Payroll from "./payrollModel.js";
import User from "../users/userModel.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

/**
 * @route   POST /api/payroll
 * @desc    Admin creates/updates payroll for employee month
 */
router.post("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { employeeId, month, baseSalary, bonus, deduction, paymentStatus, note } = req.body;

    if (!employeeId || !month || baseSalary === undefined) {
      return res.status(400).json({
        message: "employeeId, month and baseSalary are required"
      });
    }

    const employee = await User.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: "Employee not found" });
    }

    const finalBonus = Number(bonus || 0);
    const finalDeduction = Number(deduction || 0);
    const finalBase = Number(baseSalary);
    const netSalary = Math.max(finalBase + finalBonus - finalDeduction, 0);

    const updateDoc = {
      employee: employeeId,
      month,
      baseSalary: finalBase,
      bonus: finalBonus,
      deduction: finalDeduction,
      netSalary,
      paymentStatus: paymentStatus || "pending",
      paidAt: paymentStatus === "paid" ? new Date() : null,
      note: note || "",
      processedBy: req.user._id
    };

    const payroll = await Payroll.findOneAndUpdate(
      { employee: employeeId, month },
      updateDoc,
      { new: true, upsert: true, setDefaultsOnInsert: true }
    )
      .populate("employee", "name userId role")
      .populate("processedBy", "name userId");

    return res.status(200).json({
      message: "Payroll saved successfully",
      payroll
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to save payroll",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/payroll/my
 * @desc    Employee gets own payroll
 */
router.get("/my", protect, async (req, res) => {
  try {
    const payroll = await Payroll.find({ employee: req.user._id })
      .sort({ month: -1 })
      .populate("processedBy", "name userId");

    return res.status(200).json({
      count: payroll.length,
      payroll
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch payroll",
      error: error.message
    });
  }
});

/**
 * @route   GET /api/payroll
 * @desc    Admin gets all payroll (optional filters: employeeId, month, paymentStatus)
 */
router.get("/", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { employeeId, month, paymentStatus } = req.query;
    const filter = {};
    if (employeeId) filter.employee = employeeId;
    if (month) filter.month = month;
    if (paymentStatus) filter.paymentStatus = paymentStatus;

    const payroll = await Payroll.find(filter)
      .sort({ month: -1 })
      .populate("employee", "name userId role")
      .populate("processedBy", "name userId");

    return res.status(200).json({
      count: payroll.length,
      payroll
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to fetch payroll",
      error: error.message
    });
  }
});

/**
 * @route   PATCH /api/payroll/:id/status
 * @desc    Admin updates payment status
 */
router.patch("/:id/status", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const { paymentStatus } = req.body;
    if (!paymentStatus || !["pending", "paid"].includes(paymentStatus)) {
      return res.status(400).json({ message: "Valid paymentStatus is required (pending/paid)" });
    }

    const payroll = await Payroll.findById(req.params.id);
    if (!payroll) {
      return res.status(404).json({ message: "Payroll record not found" });
    }

    payroll.paymentStatus = paymentStatus;
    payroll.paidAt = paymentStatus === "paid" ? new Date() : null;
    payroll.processedBy = req.user._id;

    await payroll.save();
    await payroll.populate("employee", "name userId role");
    await payroll.populate("processedBy", "name userId");

    return res.status(200).json({
      message: "Payroll status updated successfully",
      payroll
    });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to update payroll status",
      error: error.message
    });
  }
});

/**
 * @route   DELETE /api/payroll/:id
 * @desc    Admin deletes payroll record
 */
router.delete("/:id", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const doc = await Payroll.findByIdAndDelete(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: "Payroll record not found" });
    }

    return res.status(200).json({ message: "Payroll deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Failed to delete payroll",
      error: error.message
    });
  }
});

export default router;