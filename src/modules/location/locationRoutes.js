import express from "express";
import EmployeeLocation from "./locationModel.js";
import { protect, authorizeRoles } from "../../middleware/authMiddleware.js";

const router = express.Router();

/**
 * @route   POST /api/location/my
 * @desc    Employee updates own current location
 */
router.post("/my", protect, async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { lat, lng, accuracy, speed, heading, trackingOn } = req.body;

    if (typeof lat !== "number" || typeof lng !== "number") {
      return res.status(400).json({ message: "lat and lng are required numbers" });
    }

    const doc = await EmployeeLocation.findOneAndUpdate(
      { employee: userId },
      {
        employee: userId,
        lat,
        lng,
        accuracy: accuracy ?? null,
        speed: speed ?? null,
        heading: heading ?? null,
        trackingOn: trackingOn ?? true,
        updatedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("employee", "name userId email");

    // Emit live update only to admin room
    const io = req.app.get("io");
    if (io) io.to("room:admins").emit("employee:location:update", doc);

    return res.status(200).json({
      message: "Location updated",
      location: doc,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to update location",
      error: e.message,
    });
  }
});

/**
 * @route   POST /api/location/my/tracking
 * @desc    Employee turns tracking ON/OFF
 */
router.post("/my/tracking", protect, async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;
    const { trackingOn } = req.body;

    if (typeof trackingOn !== "boolean") {
      return res.status(400).json({ message: "trackingOn must be boolean" });
    }

    const doc = await EmployeeLocation.findOneAndUpdate(
      { employee: userId },
      {
        employee: userId,
        trackingOn,
        updatedAt: new Date(),
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).populate("employee", "name userId email role");

    // Emit tracking state update only to admin room
    const io = req.app.get("io");
    if (io) io.to("room:admins").emit("employee:location:update", doc);

    return res.status(200).json({
      message: `Tracking ${trackingOn ? "enabled" : "disabled"}`,
      location: doc,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to update tracking",
      error: e.message,
    });
  }
});

/**
 * @route   GET /api/location/my/latest
 * @desc    Employee gets own latest stored location
 */
router.get("/my/latest", protect, async (req, res) => {
  try {
    const userId = req.user?._id || req.user?.id;

    const location = await EmployeeLocation.findOne({ employee: userId })
      .populate("employee", "name userId email")
      .sort({ updatedAt: -1 });

    return res.status(200).json({ location: location || null });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to fetch latest location",
      error: e.message,
    });
  }
});

/**
 * @route   GET /api/location/admin/all
 * @desc    Admin gets latest locations for all employees
 */
router.get("/admin/all", protect, authorizeRoles("admin"), async (req, res) => {
  try {
    const data = await EmployeeLocation.find({})
      .populate("employee", "name userId email role")
      .sort({ updatedAt: -1 });

    return res.status(200).json({
      count: data.length,
      data,
    });
  } catch (e) {
    return res.status(500).json({
      message: "Failed to fetch locations",
      error: e.message,
    });
  }
});

export default router;