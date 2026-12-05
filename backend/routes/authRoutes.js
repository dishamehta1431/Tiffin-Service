import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// POST: User Registration
router.post("/register", async (req, res) => {
  try {
    const { name, email, phone, password, address } = req.body;

    // Check Required Fields
    if (!name || !email || !phone || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone and password are required!",
      });
    }

    // Check Existing Email
    const [existingUser] = await db.query(
      "SELECT id FROM users WHERE email = ?",
      [email],
    );

    if (existingUser.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Email already registered!",
      });
    }

    // Hash Password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert User into Database
    const [result] = await db.query(
      `INSERT INTO users
            (full_name, email, phone, password, role, address)
            VALUES (?, ?, ?, ?, ?, ?)`,
      [name, email, phone, hashedPassword, "customer", address || null],
    );

    // Generate JWT Token
    const token = jwt.sign(
      {
        id: result.insertId,
        email: email,
        role: "customer",
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    // Success Response
    res.status(201).json({
      success: true,
      message: "User registered successfully!",
      userId: result.insertId,
      token: token,
    });
  } catch (error) {
    console.log("Registration Error:", error);

    res.status(500).json({
      success: false,
      message: "Registration failed",
      error: error.message,
    });
  }
});

// POST: User Login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    // Check Required Fields
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required!",
      });
    }

    // Find User by Email
    const [users] = await db.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);

    if (users.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found!",
      });
    }

    const user = users[0];

    // Compare Password
    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password!",
      });
    }

    // Generate JWT Token
    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        role: user.role,
      },
      process.env.JWT_SECRET,
      { expiresIn: "1d" },
    );

    // Success Response
    res.status(200).json({
      success: true,
      message: "Login successful!",
      user: {
        id: user.id,
        name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      token: token,
    });
  } catch (error) {
    console.log("Login Error:", error);

    res.status(500).json({
      success: false,
      message: "Login failed",
      error: error.message,
    });
  }
});


// GET: Check Logged In User
router.get("/profile", authMiddleware, (req, res) => {
  res.status(200).json({
    success: true,
    message: "User authenticated successfully!",
    user: req.user,
  });
});

// GET: Admin Dashboard Access
router.get("/admin-dashboard", authMiddleware, adminMiddleware, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Welcome to TiffinHub Admin Dashboard!",
        admin: req.user
    });
});

export default router;
