import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// POST: Add New Delivery Area
router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { area_name, pincode, delivery_charge, min_order_amount } = req.body;

    // Check Required Fields
    if (!area_name || !pincode) {
      return res.status(400).json({
        success: false,
        message: "Area name and pincode are required!",
      });
    }

    // Validate Amounts
    const charge = delivery_charge ?? 0;
    const minAmount = min_order_amount ?? 0;

    if (
      !Number.isFinite(Number(charge)) ||
      !Number.isFinite(Number(minAmount)) ||
      Number(charge) < 0 ||
      Number(minAmount) < 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Delivery charge and minimum order amount must be valid non-negative numbers!",
      });
    }

    // Insert Delivery Area
    const [result] = await db.query(
      `INSERT INTO delivery_areas
            (area_name, pincode, delivery_charge, min_order_amount)
            VALUES (?, ?, ?, ?)`,
      [area_name.trim(), String(pincode).trim(), charge, minAmount],
    );

    res.status(201).json({
      success: true,
      message: "Delivery area added successfully!",
      areaId: result.insertId,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "This delivery area already exists!",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to add delivery area",
      error: error.message,
    });
  }
});

// GET: All Delivery Areas (Admin Only)
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [areas] = await db.query(
      `SELECT *
             FROM delivery_areas
             ORDER BY created_at DESC`,
    );

    res.status(200).json({
      success: true,
      message: "Delivery areas fetched successfully!",
      data: areas,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch delivery areas",
      error: error.message,
    });
  }
});

// GET: Single Delivery Area (Admin Only)
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const [areas] = await db.query(
      `SELECT *
             FROM delivery_areas
             WHERE id = ?`,
      [id],
    );

    if (areas.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Delivery area not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Delivery area details fetched successfully!",
      data: areas[0],
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch delivery area details",
      error: error.message,
    });
  }
});

// PUT: Update Delivery Area (Admin Only)
router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const {
      area_name,
      pincode,
      delivery_charge,
      min_order_amount,
      is_available,
    } = req.body;

    // Check Required Fields
    if (
      !area_name ||
      !pincode ||
      delivery_charge === undefined ||
      min_order_amount === undefined ||
      ![0, 1, false, true].includes(is_available)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide all delivery area details!",
      });
    }

    // Validate Amounts
    if (
      !Number.isFinite(Number(delivery_charge)) ||
      !Number.isFinite(Number(min_order_amount)) ||
      Number(delivery_charge) < 0 ||
      Number(min_order_amount) < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid delivery charge or minimum order amount!",
      });
    }

    // Update Delivery Area
    const [result] = await db.query(
      `UPDATE delivery_areas
             SET area_name = ?,
                 pincode = ?,
                 delivery_charge = ?,
                 min_order_amount = ?,
                 is_available = ?
             WHERE id = ?`,
      [
        area_name.trim(),
        String(pincode).trim(),
        delivery_charge,
        min_order_amount,
        Number(is_available),
        id,
      ],
    );

    if (result.affectedRows === 0) {
      const [areas] = await db.query(
        "SELECT id FROM delivery_areas WHERE id = ?",
        [id],
      );

      if (areas.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Delivery area not found!",
        });
      }
    }

    res.status(200).json({
      success: true,
      message: "Delivery area updated successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update delivery area",
      error: error.message,
    });
  }
});

// DELETE: Delivery Area (Admin Only)
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    // Delete Delivery Area
    const [result] = await db.query("DELETE FROM delivery_areas WHERE id = ?", [
      id,
    ]);

    // Check Area Exists
    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Delivery area not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Delivery area deleted successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete delivery area",
      error: error.message,
    });
  }
});


// GET: Check Delivery Availability (Public API)
router.get("/check/:pincode", async (req, res) => {
    try {
        const { pincode } = req.params;

        // Validate Pincode
        if (!/^\d{6}$/.test(pincode)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 6-digit pincode!"
            });
        }

        // Check Delivery Area
        const [areas] = await db.query(
            `SELECT
                id,
                area_name,
                pincode,
                delivery_charge,
                min_order_amount,
                is_available
             FROM delivery_areas
             WHERE pincode = ?`,
            [pincode]
        );

        if (areas.length === 0 || areas[0].is_available !== 1) {
            return res.status(200).json({
                success: true,
                available: false,
                message: "Sorry! Delivery is not available in your area."
            });
        }

        res.status(200).json({
            success: true,
            available: true,
            message: "Great! Delivery is available in your area.",
            data: areas[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to check delivery availability",
            error: error.message
        });
    }
});


export default router;
