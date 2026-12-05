import express from "express";
import { db } from "../config/db.js";

const router = express.Router();

// GET: All Foods
router.get("/", async (req, res) => {
  try {
    const [foods] = await db.query("SELECT * FROM foods ORDER BY id DESC");

    res.status(200).json({
      success: true,
      message: "Foods fetched successfully!",
      data: foods,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch foods",
      error: error.message,
    });
  }
});

// POST: Add New Food
router.post("/", async (req, res) => {
  try {
    const {
      category_id,
      food_name,
      description,
      price,
      image,
      food_type,
      is_available,
    } = req.body;

    if (!category_id || !food_name || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Category, food name and price are required!",
      });
    }

    const [result] = await db.query(
      `INSERT INTO foods
            (category_id, food_name, description, price, image, food_type, is_available)
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        category_id,
        food_name,
        description || null,
        price,
        image || null,
        food_type || "veg",
        is_available ?? 1,
      ],
    );

    res.status(201).json({
      success: true,
      message: "Food added successfully!",
      foodId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to add food",
      error: error.message,
    });
  }
});

// PUT: Update Food
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      category_id,
      food_name,
      description,
      price,
      image,
      food_type,
      is_available,
    } = req.body;

    if (!category_id || !food_name || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Category, food name and price are required!",
      });
    }

    const [result] = await db.query(
      `UPDATE foods SET
            category_id = ?,
            food_name = ?,
            description = ?,
            price = ?,
            image = ?,
            food_type = ?,
            is_available = ?
            WHERE id = ?`,
      [
        category_id,
        food_name,
        description || null,
        price,
        image || null,
        food_type || "veg",
        is_available ?? 1,
        id,
      ],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Food not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Food updated successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update food",
      error: error.message,
    });
  }
});


// DELETE: Delete Food
router.delete("/:id", async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query(
            "DELETE FROM foods WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Food not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Food deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete food",
            error: error.message
        });
    }
});


export default router;
