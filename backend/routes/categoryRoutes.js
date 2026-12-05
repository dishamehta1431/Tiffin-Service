import express from "express";
import { db } from "../config/db.js";

const router = express.Router();

// GET: All Categories
router.get("/", async (req, res) => {
  try {
    const [categories] = await db.query(
      "SELECT * FROM food_categories ORDER BY id DESC",
    );

    res.status(200).json({
      success: true,
      message: "Categories fetched successfully!",
      data: categories,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch categories",
      error: error.message,
    });
  }
});

// POST: Add New Category
router.post("/", async (req, res) => {
  try {
    const { category_name, description } = req.body;

    if (!category_name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required!",
      });
    }

    const [result] = await db.query(
      "INSERT INTO food_categories (category_name, description) VALUES (?, ?)",
      [category_name, description || null],
    );

    res.status(201).json({
      success: true,
      message: "Category added successfully!",
      categoryId: result.insertId,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to add category",
      error: error.message,
    });
  }
});
// PUT: Update Category
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { category_name, description } = req.body;

    if (!category_name) {
      return res.status(400).json({
        success: false,
        message: "Category name is required!",
      });
    }

    const [result] = await db.query(
      "UPDATE food_categories SET category_name = ?, description = ? WHERE id = ?",
      [category_name, description || null, id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Category not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Category updated successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update category",
      error: error.message,
    });
  }
});

// DELETE: Delete Category
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const [result] = await db.query(
      "DELETE FROM food_categories WHERE id = ?",
      [id],
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: "Category not found!",
      });
    }

    res.status(200).json({
      success: true,
      message: "Category deleted successfully!",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete category",
      error: error.message,
    });
  }
});

export default router;
