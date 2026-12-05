
import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";
import { randomBytes } from "crypto";

const router = express.Router();

// POST: Place New Order
router.post("/", authMiddleware, async (req, res) => {
    let connection;

    try {
        const { items, delivery_address } = req.body;

        // Validate Request
        if (
            !Array.isArray(items) ||
            items.length === 0 ||
            !delivery_address?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Food items and delivery address are required!"
            });
        }

        // Validate Food IDs and Quantities
        const itemMap = new Map();

        for (const item of items) {
            const foodId = Number(item.food_id);
            const quantity = Number(item.quantity);

            if (
                !Number.isInteger(foodId) ||
                foodId <= 0 ||
                !Number.isInteger(quantity) ||
                quantity <= 0
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid food ID or quantity!",
                    received_item: item
                });
            }

            itemMap.set(
                foodId,
                (itemMap.get(foodId) || 0) + quantity
            );
        }

        connection = await db.getConnection();

        // Start Transaction
        await connection.beginTransaction();

        // Fetch Actual Food Prices
        const foodIds = [...itemMap.keys()];
        const placeholders = foodIds.map(() => "?").join(",");

        const [foods] = await connection.query(
            `SELECT id, food_name, price, is_available
             FROM foods
             WHERE id IN (${placeholders})
             FOR UPDATE`,
            foodIds
        );

        // Validate Food IDs
        if (foods.length !== foodIds.length) {
            await connection.rollback();

            const foundFoodIds = foods.map(
                food => Number(food.id)
            );

            const missingFoodIds = foodIds.filter(
                id => !foundFoodIds.includes(Number(id))
            );

            return res.status(404).json({
                success: false,
                message: "One or more food items were not found!",
                requested_food_ids: foodIds,
                found_food_ids: foundFoodIds,
                missing_food_ids: missingFoodIds
            });
        }

        // Calculate Order Amount
        let totalAmountInPaise = 0;
        const orderItems = [];

        for (const food of foods) {
            if (!food.is_available) {
                await connection.rollback();

                return res.status(400).json({
                    success: false,
                    message: `${food.food_name} is currently unavailable!`
                });
            }

            const quantity = itemMap.get(Number(food.id));
            const priceInPaise = Math.round(
                Number(food.price) * 100
            );

            const subtotalInPaise = priceInPaise * quantity;

            totalAmountInPaise += subtotalInPaise;

            orderItems.push({
                food_id: food.id,
                quantity,
                price: (priceInPaise / 100).toFixed(2),
                subtotal: (subtotalInPaise / 100).toFixed(2)
            });
        }

        // Demo Delivery Charge: ₹30
        const deliveryChargeInPaise = 3000;
        const discountInPaise = 0;

        const finalAmountInPaise =
            totalAmountInPaise +
            deliveryChargeInPaise -
            discountInPaise;

        // Generate Unique Order Number
        const orderNumber =
            `TH-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`;

        // Insert Main Order
        const [orderResult] = await connection.query(
            `INSERT INTO orders
            (user_id, order_number, total_amount, delivery_charge,
             discount, final_amount, delivery_address)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                req.user.id,
                orderNumber,
                (totalAmountInPaise / 100).toFixed(2),
                (deliveryChargeInPaise / 100).toFixed(2),
                (discountInPaise / 100).toFixed(2),
                (finalAmountInPaise / 100).toFixed(2),
                delivery_address.trim()
            ]
        );

        const orderId = orderResult.insertId;

        // Insert Order Items
        for (const item of orderItems) {
            await connection.query(
                `INSERT INTO order_items
                (order_id, food_id, quantity, price, subtotal)
                VALUES (?, ?, ?, ?, ?)`,
                [
                    orderId,
                    item.food_id,
                    item.quantity,
                    item.price,
                    item.subtotal
                ]
            );
        }

        // Complete Transaction
        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Order placed successfully!",
            data: {
                order_id: orderId,
                order_number: orderNumber,
                total_amount: (totalAmountInPaise / 100).toFixed(2),
                delivery_charge: "30.00",
                discount: "0.00",
                final_amount: (finalAmountInPaise / 100).toFixed(2),
                order_status: "placed",
                payment_status: "pending",
                items: orderItems
            }
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        res.status(500).json({
            success: false,
            message: "Failed to place order",
            error: error.message
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
});


// GET: Fetch Logged-in User's Orders
router.get("/my-orders", authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;

        const [orders] = await db.query(
            `SELECT
                id,
                order_number,
                total_amount,
                delivery_charge,
                discount,
                final_amount,
                payment_status,
                order_status,
                delivery_address,
                created_at
             FROM orders
             WHERE user_id = ?
             ORDER BY created_at DESC`,
            [userId]
        );

        res.status(200).json({
            success: true,
            message: "My orders fetched successfully!",
            data: orders
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch my orders",
            error: error.message
        });
    }
});


// GET: Fetch All Orders (Admin Only)
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [orders] = await db.query(
            `SELECT
                o.id,
                o.user_id,
                u.full_name,
                u.email,
                u.phone,
                o.order_number,
                o.total_amount,
                o.delivery_charge,
                o.discount,
                o.final_amount,
                o.payment_status,
                o.order_status,
                o.delivery_address,
                o.created_at
             FROM orders o
             INNER JOIN users u ON o.user_id = u.id
             ORDER BY o.created_at DESC`
        );

        res.status(200).json({
            success: true,
            message: "All orders fetched successfully!",
            data: orders
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch all orders",
            error: error.message
        });
    }
});


// GET: Fetch Single Order Details (Admin Only)
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [orders] = await db.query(
            `SELECT
                o.id,
                o.user_id,
                u.full_name,
                u.email,
                u.phone,
                o.order_number,
                o.total_amount,
                o.delivery_charge,
                o.discount,
                o.final_amount,
                o.payment_status,
                o.order_status,
                o.delivery_address,
                o.created_at
             FROM orders o
             INNER JOIN users u ON o.user_id = u.id
             WHERE o.id = ?`,
            [id]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found!"
            });
        }

        // Fetch Food Items
        const [items] = await db.query(
            `SELECT
                oi.food_id,
                f.food_name,
                oi.quantity,
                oi.price,
                oi.subtotal
             FROM order_items oi
             INNER JOIN foods f ON oi.food_id = f.id
             WHERE oi.order_id = ?`,
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Order details fetched successfully!",
            data: {
                ...orders[0],
                items
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch order details",
            error: error.message
        });
    }
});


// PUT: Update Order Status (Admin Only)
router.put("/:id/status", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { order_status } = req.body;

        const allowedStatuses = [
            "placed",
            "confirmed",
            "preparing",
            "out_for_delivery",
            "delivered",
            "cancelled"
        ];

        if (!allowedStatuses.includes(order_status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid order status!"
            });
        }

        const [result] = await db.query(
            `UPDATE orders
             SET order_status = ?
             WHERE id = ?`,
            [order_status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Order status updated successfully!",
            data: {
                order_id: Number(id),
                order_status
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update order status",
            error: error.message
        });
    }
});


// PUT: Cancel My Order (Customer Only)
router.put("/:id/cancel", authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.id;

        const [orders] = await db.query(
            `SELECT id, order_status
             FROM orders
             WHERE id = ? AND user_id = ?`,
            [id, userId]
        );

        if (orders.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Order not found!"
            });
        }

        const currentStatus = orders[0].order_status;

        if (!["placed", "confirmed"].includes(currentStatus)) {
            return res.status(400).json({
                success: false,
                message: "This order cannot be cancelled!"
            });
        }

        await db.query(
            `UPDATE orders
             SET order_status = 'cancelled'
             WHERE id = ? AND user_id = ?`,
            [id, userId]
        );

        res.status(200).json({
            success: true,
            message: "Order cancelled successfully!",
            data: {
                order_id: Number(id),
                order_status: "cancelled"
            }
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to cancel order",
            error: error.message
        });
    }
});

export default router;
