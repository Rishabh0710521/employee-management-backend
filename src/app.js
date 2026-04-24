import express from "express";
import cors from "cors";

import authRoutes from "./modules/auth/authRoutes.js";
import userRoutes from "./modules/users/userRoutes.js";
import scheduleRoutes from "./modules/schedules/scheduleRoutes.js";
import attendanceRoutes from "./modules/attendance/attendanceRoutes.js";
import payrollRoutes from "./modules/payroll/payrollRoutes.js";
import dashboardRoutes from "./modules/dashboard/dashboardRoutes.js";
import workRoutes from "./modules/work/workRoutes.js";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/api/attendance", attendanceRoutes);
app.use("/api/payroll", payrollRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/work", workRoutes);

// Health
app.get("/api/health", (req, res) => {
  res.status(200).json({ ok: true, message: "Server is healthy" });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/schedules", scheduleRoutes);

export default app;