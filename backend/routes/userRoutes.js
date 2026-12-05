
import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// Authentication required for all routes
router.use(authMiddleware);

// GET: Fetch All Users (Admin Only)
router.get("/", adminMiddleware, async (req, res) => {
    try {
        const [users] = await db.query(
            `SELECT id, full_name, email, phone, address, role, created_at
             FROM users
             ORDER BY id DESC`
        );

        res.status(200).json({
            success: true,
            message: "Users fetched successfully!",
            data: users
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch users",
            error: error.message
        });
    }
});

// GET: Fetch Single User (Own Profile or Admin)
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        if (
            req.user.role !== "admin" &&
            Number(req.user.id) !== Number(id)
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only access your own profile!"
            });
        }

        const [users] = await db.query(
            `SELECT id, full_name, email, phone, address, role, created_at
             FROM users
             WHERE id = ?`,
            [id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "User fetched successfully!",
            data: users[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch user",
            error: error.message
        });
    }
});

// PUT: Update User (Own Profile or Admin)
router.put("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        const { full_name, email, phone, address } = req.body;

        if (
            req.user.role !== "admin" &&
            Number(req.user.id) !== Number(id)
        ) {
            return res.status(403).json({
                success: false,
                message: "You can only update your own profile!"
            });
        }

        if (!full_name || !phone) {
            return res.status(400).json({
                success: false,
                message: "Name and phone are required!"
            });
        }

        // Get existing user
        const [existingUsers] = await db.query(
            "SELECT id, email FROM users WHERE id = ?",
            [id]
        );

        if (existingUsers.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found!"
            });
        }

        const updatedEmail = email || existingUsers[0].email;

        // Check duplicate email
        const [duplicateEmail] = await db.query(
            "SELECT id FROM users WHERE email = ? AND id != ?",
            [updatedEmail, id]
        );

        if (duplicateEmail.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Email already registered!"
            });
        }

        await db.query(
            `UPDATE users
             SET full_name = ?, email = ?, phone = ?, address = ?
             WHERE id = ?`,
            [
                full_name,
                updatedEmail,
                phone,
                address || null,
                id
            ]
        );

        res.status(200).json({
            success: true,
            message: "User updated successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update user",
            error: error.message
        });
    }
});

// DELETE: Delete User (Admin Only)
router.delete("/:id", adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        if (Number(id) === Number(req.user.id)) {
            return res.status(400).json({
                success: false,
                message: "You cannot delete your own admin account!"
            });
        }

        const [result] = await db.query(
            "DELETE FROM users WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "User deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete user",
            error: error.message
        });
    }
});

export default router;
