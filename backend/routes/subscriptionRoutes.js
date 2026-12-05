import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();
// POST: Create New Subscription
router.post("/", authMiddleware, async (req, res) => {
    try {
        const {
            plan_name,
            plan_type,
            meal_type,
            start_date,
            end_date,
            total_amount
        } = req.body;

        // Validate Required Fields
        if (
            !plan_name ||
            !plan_type ||
            !start_date ||
            !end_date ||
            total_amount === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "All required fields are mandatory!"
            });
        }

        // Validate Plan Type
        if (!["weekly", "monthly"].includes(plan_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription plan type!"
            });
        }

        // Validate Meal Type
        const validMealTypes = ["lunch", "dinner", "both"];

        const selectedMealType = meal_type || "lunch";

        if (!validMealTypes.includes(selectedMealType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid meal type!"
            });
        }

        // Validate Amount
        if (
            !/^\d+(\.\d{1,2})?$/.test(String(total_amount)) ||
            Number(total_amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription amount!"
            });
        }

        // Validate Dates
        const validDate = (date) =>
            /^\d{4}-\d{2}-\d{2}$/.test(date) &&
            !Number.isNaN(Date.parse(date)) &&
            new Date(date).toISOString().slice(0, 10) === date;

        if (!validDate(start_date) || !validDate(end_date)) {
            return res.status(400).json({
                success: false,
                message: "Invalid date format! Use YYYY-MM-DD."
            });
        }

        if (end_date < start_date) {
            return res.status(400).json({
                success: false,
                message: "End date must be after or equal to start date!"
            });
        }

        // Insert Subscription
        const [result] = await db.query(
            `INSERT INTO subscriptions
            (user_id, plan_name, plan_type, meal_type,
             start_date, end_date, total_amount)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.id,
                plan_name.trim(),
                plan_type,
                selectedMealType,
                start_date,
                end_date,
                total_amount
            ]
        );

        res.status(201).json({
            success: true,
            message: "Subscription created successfully!",
            subscriptionId: result.insertId
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to create subscription",
            error: error.message
        });
    }
});
// GET: My Subscriptions
router.get("/my-subscriptions", authMiddleware, async (req, res) => {
    try {
        const [subscriptions] = await db.query(
            `SELECT *
             FROM subscriptions
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [req.user.id]
        );

        res.status(200).json({
            success: true,
            message: "My subscriptions fetched successfully!",
            data: subscriptions
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch subscriptions",
            error: error.message
        });
    }
});

// GET: All Subscriptions (Admin Only)
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [subscriptions] = await db.query(
            `SELECT
                subscriptions.*,
                users.full_name,
                users.email,
                users.phone
            FROM subscriptions
            INNER JOIN users
            ON subscriptions.user_id = users.id
            ORDER BY subscriptions.created_at DESC`
        );

        res.status(200).json({
            success: true,
            message: "All subscriptions fetched successfully!",
            data: subscriptions
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch all subscriptions",
            error: error.message
        });
    }
});
// GET: Single Subscription (Admin Only)
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [subscriptions] = await db.query(
            `SELECT
                subscriptions.*,
                users.full_name,
                users.email,
                users.phone
            FROM subscriptions
            INNER JOIN users
            ON subscriptions.user_id = users.id
            WHERE subscriptions.id = ?`,
            [id]
        );

        if (subscriptions.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Subscription details fetched successfully!",
            data: subscriptions[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch subscription details",
            error: error.message
        });
    }
});

// PUT: Update Subscription Status (Admin Only)
router.put("/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const validStatuses = [
            "pending",
            "active",
            "paused",
            "cancelled",
            "completed"
        ];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid subscription status!"
            });
        }

        const [result] = await db.query(
            `UPDATE subscriptions
             SET status = ?
             WHERE id = ?`,
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Subscription status updated successfully!",
            status
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update subscription status",
            error: error.message
        });
    }
});
// PUT: Cancel My Subscription
router.put("/:id/cancel", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const [subscriptions] = await db.query(
            `SELECT * FROM subscriptions
             WHERE id = ? AND user_id = ?`,
            [id, userId]
        );

        if (subscriptions.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Subscription not found!"
            });
        }

        const subscription = subscriptions[0];

        if (!["pending", "active"].includes(subscription.status)) {
            return res.status(400).json({
                success: false,
                message: "This subscription cannot be cancelled!"
            });
        }

        await db.query(
            `UPDATE subscriptions
             SET status = 'cancelled'
             WHERE id = ?`,
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Subscription cancelled successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to cancel subscription",
            error: error.message
        });
    }
});

export default router;