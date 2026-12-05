
import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// CUSTOMER: Add Special Order
router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            meal_name,
            request_date,
            phone,
            notes
        } = req.body;

        if (!meal_name || !request_date) {
            return res.status(400).json({
                success: false,
                message: "Meal name and request date are required!"
            });
        }

        const [result] = await db.query(
            `INSERT INTO special_orders
            (user_id, meal_name, request_date, phone, notes)
            VALUES (?, ?, ?, ?, ?)`,
            [
                req.user.id,
                meal_name,
                request_date,
                phone || null,
                notes || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Special order request added successfully!",
            specialOrderId: result.insertId
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to add special order!",
            error: error.message
        });
    }
});


// ADMIN: Get All Special Orders
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [requests] = await db.query(
            `SELECT
                so.id,
                so.user_id,
                so.meal_name,
                so.request_date,
                so.phone,
                so.notes,
                so.status,
                so.created_at,
                u.full_name AS customer_name,
                u.email
            FROM special_orders so
            INNER JOIN users u ON so.user_id = u.id
            ORDER BY so.id DESC`
        );

        res.status(200).json({
            success: true,
            message: "Special order requests fetched successfully!",
            data: requests
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch special orders!",
            error: error.message
        });
    }
});


// ADMIN: Get Single Special Order
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [requests] = await db.query(
            `SELECT
                so.*,
                u.full_name AS customer_name,
                u.email
            FROM special_orders so
            INNER JOIN users u ON so.user_id = u.id
            WHERE so.id = ?`,
            [id]
        );

        if (requests.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Special order not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Special order fetched successfully!",
            data: requests[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch special order!",
            error: error.message
        });
    }
});


// ADMIN: Update Special Order Status
router.put("/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const allowedStatuses = [
            "pending",
            "approved",
            "preparing",
            "completed",
            "rejected"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid special order status!"
            });
        }

        const [result] = await db.query(
            `UPDATE special_orders
             SET status = ?
             WHERE id = ?`,
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Special order not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Special order status updated successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update special order status!",
            error: error.message
        });
    }
});

export default router;
