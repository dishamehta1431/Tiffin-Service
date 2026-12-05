import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

import { randomBytes } from "crypto";

// POST: Create Demo Order Payment
router.post("/order/:orderId", authMiddleware, async (req, res) => {
  let connection;

  try {
    const { orderId } = req.params;
    const { payment_method } = req.body;

    const validMethods = ["cash", "upi", "card", "net_banking"];

    // Validate Payment Method
    if (!validMethods.includes(payment_method)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method!",
      });
    }

    if (!Number.isInteger(Number(orderId)) || Number(orderId) <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid order ID!",
      });
    }

    connection = await db.getConnection();
    await connection.beginTransaction();

    // Fetch Customer Order
    const [orders] = await connection.query(
      `SELECT id, user_id, final_amount, order_status
             FROM orders
             WHERE id = ? AND user_id = ?
             FOR UPDATE`,
      [orderId, req.user.id],
    );

    if (orders.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Order not found!",
      });
    }

    const order = orders[0];

    // Check Cancelled Order
    if (order.order_status === "cancelled") {
      await connection.rollback();

      return res.status(400).json({
        success: false,
        message: "Payment is not allowed for cancelled orders!",
      });
    }

    // Check Existing Successful Payment
    const [existingPayments] = await connection.query(
      `SELECT id
             FROM payments
             WHERE order_id = ?
             AND payment_status = 'success'`,
      [orderId],
    );

    if (existingPayments.length > 0) {
      await connection.rollback();

      return res.status(409).json({
        success: false,
        message: "Payment already completed for this order!",
      });
    }

    // Demo Payment Status
    const paymentStatus = payment_method === "cash" ? "pending" : "success";

    const transactionId =
      paymentStatus === "success"
        ? `TH-PAY-${Date.now()}-${randomBytes(3).toString("hex").toUpperCase()}`
        : null;

    // Insert Payment Record
    const [paymentResult] = await connection.query(
      `INSERT INTO payments
            (order_id, user_id, amount, payment_method,
             transaction_id, payment_status)
            VALUES (?, ?, ?, ?, ?, ?)`,
      [
        order.id,
        req.user.id,
        order.final_amount,
        payment_method,
        transactionId,
        paymentStatus,
      ],
    );

    // Update Order Payment Status
    const orderPaymentStatus = paymentStatus === "success" ? "paid" : "pending";

    await connection.query(
      `UPDATE orders
             SET payment_status = ?
             WHERE id = ?`,
      [orderPaymentStatus, order.id],
    );

    await connection.commit();

    res.status(201).json({
      success: true,
      message: "Demo payment record created successfully!",
      data: {
        payment_id: paymentResult.insertId,
        order_id: order.id,
        amount: order.final_amount,
        payment_method,
        transaction_id: transactionId,
        payment_status: paymentStatus,
      },
    });
  } catch (error) {
    if (connection) {
      await connection.rollback();
    }

    res.status(500).json({
      success: false,
      message: "Failed to create payment",
      error: error.message,
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// GET: My Payment History
router.get("/my-payments", authMiddleware, async (req, res) => {
  try {
    const [payments] = await db.query(
      `SELECT 
                id,
                order_id,
                subscription_id,
                amount,
                payment_method,
                transaction_id,
                payment_status,
                payment_date
            FROM payments
            WHERE user_id = ?
            ORDER BY payment_date DESC`,
      [req.user.id],
    );

    res.status(200).json({
      success: true,
      message: "Payment history fetched successfully!",
      data: payments,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment history",
      error: error.message,
    });
  }
});
// GET: All Payments (Admin Only)
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [payments] = await db.query(
      `SELECT
                payments.*,
                users.full_name,
                users.email,
                users.phone
            FROM payments
            INNER JOIN users
            ON payments.user_id = users.id
            ORDER BY payments.payment_date DESC`,
    );

    res.status(200).json({
      success: true,
      message: "All payments fetched successfully!",
      data: payments,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch all payments",
      error: error.message,
    });
  }
});

// GET: Single Payment Details (Admin Only)
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [payments] = await db.query(
      `SELECT
                payments.*,
                users.full_name,
                users.email,
                users.phone
            FROM payments
            INNER JOIN users
            ON payments.user_id = users.id
            WHERE payments.id = ?`,
      [id],
    );

    if (payments.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Payment not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Payment details fetched successfully!",
      data: payments[0],
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch payment details",
      error: error.message,
    });
  }
});

export default router;
