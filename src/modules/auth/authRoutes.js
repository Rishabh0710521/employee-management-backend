import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../users/userModel.js";

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, userId, password, role, designation, baseSalary } = req.body;

    if (!name || !userId || !password) {
      return res.status(400).json({ message: "name, userId, password required" });
    }

    const existing = await User.findOne({ userId });
    if (existing) return res.status(400).json({ message: "User ID already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      userId,
      password: hashedPassword,
      role: role || "employee",
      designation: designation || "",
      baseSalary: baseSalary || 0
    });

    res.status(201).json({
      message: "User registered successfully",
      user: { id: user._id, name: user.name, userId: user.userId, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { userId, password } = req.body;

    if (!userId || !password) {
      return res.status(400).json({ message: "userId and password required" });
    }

    const user = await User.findOne({ userId });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id, role: user.role, userId: user.userId },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.json({
      message: "Login successful",
      token,
      user: { id: user._id, name: user.name, userId: user.userId, role: user.role }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;