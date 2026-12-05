
import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// POST: Add New Review
router.post("/", authMiddleware, async (req, res) => {
    try {
        const { food_id, order_id, rating, review_text } = req.body;
        const userId = req.user.id;

        if (!food_id || !rating) {
            return res.status(400).json({
                success: false,
                message: "Food ID and rating are required!"
            });
        }

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                message: "Rating must be between 1 and 5!"
            });
        }

        const [foods] = await db.query(
            "SELECT id FROM foods WHERE id = ?",
            [food_id]
        );

        if (foods.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Food not found!"
            });
        }

        if (order_id) {
            const [orders] = await db.query(
                `SELECT id FROM orders
                 WHERE id = ? AND user_id = ?`,
                [order_id, userId]
            );

            if (orders.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Order not found!"
                });
            }

            const [orderItems] = await db.query(
                `SELECT id FROM order_items
                 WHERE order_id = ? AND food_id = ?`,
                [order_id, food_id]
            );

            if (orderItems.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "This food does not belong to the selected order!"
                });
            }
        }

        const [result] = await db.query(
            `INSERT INTO reviews
            (user_id, food_id, order_id, rating, review_text, status)
            VALUES (?, ?, ?, ?, ?, 'pending')`,
            [userId, food_id, order_id || null, rating, review_text || null]
        );

        res.status(201).json({
            success: true,
            message: "Review submitted successfully! Waiting for admin approval.",
            reviewId: result.insertId
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to submit review",
            error: error.message
        });
    }
});

// GET: Approved Reviews (Public)
router.get("/approved", async (req, res) => {
    try {
        const [reviews] = await db.query(
            `SELECT
                reviews.id,
                reviews.rating,
                reviews.review_text,
                reviews.created_at,
                users.full_name,
                foods.food_name,
                foods.image
             FROM reviews
             INNER JOIN users ON reviews.user_id = users.id
             INNER JOIN foods ON reviews.food_id = foods.id
             WHERE reviews.status = 'approved'
             ORDER BY reviews.created_at DESC`
        );

        res.status(200).json({
            success: true,
            message: "Approved reviews fetched successfully!",
            data: reviews
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch approved reviews",
            error: error.message
        });
    }
});

// GET: My Reviews
router.get("/my-reviews", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;

        const [reviews] = await db.query(
            `SELECT reviews.*, foods.food_name, foods.image
             FROM reviews
             INNER JOIN foods ON reviews.food_id = foods.id
             WHERE reviews.user_id = ?
             ORDER BY reviews.created_at DESC`,
            [userId]
        );

        res.status(200).json({
            success: true,
            message: "My reviews fetched successfully!",
            data: reviews
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch my reviews",
            error: error.message
        });
    }
});

// GET: All Reviews (Admin Only)
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [reviews] = await db.query(
            `SELECT
                reviews.*,
                users.full_name,
                users.email,
                foods.food_name,
                foods.image
             FROM reviews
             INNER JOIN users ON reviews.user_id = users.id
             LEFT JOIN foods ON reviews.food_id = foods.id
             ORDER BY reviews.created_at DESC`
        );

        res.status(200).json({
            success: true,
            message: "All reviews fetched successfully!",
            data: reviews
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch all reviews",
            error: error.message
        });
    }
});

// GET: Single Review (Admin Only)
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [reviews] = await db.query(
            `SELECT
                reviews.*,
                users.full_name,
                users.email,
                users.phone,
                foods.food_name,
                foods.image
             FROM reviews
             INNER JOIN users ON reviews.user_id = users.id
             LEFT JOIN foods ON reviews.food_id = foods.id
             WHERE reviews.id = ?`,
            [id]
        );

        if (reviews.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Review not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Review details fetched successfully!",
            data: reviews[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch review details",
            error: error.message
        });
    }
});

// PUT: Update Review Status (Admin Only)
router.put("/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const validStatuses = ["pending", "approved", "hidden"];

        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid review status!"
            });
        }

        const [result] = await db.query(
            "UPDATE reviews SET status = ? WHERE id = ?",
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Review not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Review status updated successfully!",
            status
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update review status",
            error: error.message
        });
    }
});

// DELETE: Review (Admin Only)
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query(
            "DELETE FROM reviews WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Review not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Review deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete review",
            error: error.message
        });
    }
});

export default router;
