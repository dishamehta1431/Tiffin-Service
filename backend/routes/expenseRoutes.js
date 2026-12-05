
import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// POST: Add New Expense (Admin Only)
router.post("/", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const {
            expense_title,
            category,
            amount,
            expense_date,
            description
        } = req.body;

        if (!expense_title || amount === undefined || !expense_date) {
            return res.status(400).json({
                success: false,
                message: "Expense title, amount and expense date are required!"
            });
        }

        const validCategories = [
            "ingredients",
            "packaging",
            "delivery",
            "salary",
            "rent",
            "electricity",
            "other"
        ];

        const expenseCategory = category || "other";

        if (!validCategories.includes(expenseCategory)) {
            return res.status(400).json({
                success: false,
                message: "Invalid expense category!"
            });
        }

        if (
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Expense amount must be greater than zero!"
            });
        }

        const validDate =
            /^\d{4}-\d{2}-\d{2}$/.test(expense_date) &&
            !Number.isNaN(Date.parse(expense_date)) &&
            new Date(expense_date).toISOString().slice(0, 10) === expense_date;

        if (!validDate) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid date in YYYY-MM-DD format!"
            });
        }

        const [result] = await db.query(
            `INSERT INTO expenses
            (expense_title, category, amount, expense_date, description)
            VALUES (?, ?, ?, ?, ?)`,
            [
                expense_title.trim(),
                expenseCategory,
                amount,
                expense_date,
                description || null
            ]
        );

        res.status(201).json({
            success: true,
            message: "Expense added successfully!",
            expenseId: result.insertId
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to add expense",
            error: error.message
        });
    }
});


// GET: All Expenses (Admin Only)
router.get("/all", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [expenses] = await db.query(
            `SELECT *
             FROM expenses
             ORDER BY expense_date DESC, created_at DESC`
        );

        res.status(200).json({
            success: true,
            message: "Expenses fetched successfully!",
            data: expenses
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch expenses",
            error: error.message
        });
    }
});


// GET: Filter Expenses by Date (Admin Only)
router.get("/filter/date", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { start_date, end_date } = req.query;

        if (!start_date || !end_date) {
            return res.status(400).json({
                success: false,
                message: "Start date and end date are required!"
            });
        }

        const isValidDate = (date) => {
            return (
                /^\d{4}-\d{2}-\d{2}$/.test(date) &&
                !Number.isNaN(Date.parse(date)) &&
                new Date(date).toISOString().slice(0, 10) === date
            );
        };

        if (!isValidDate(start_date) || !isValidDate(end_date)) {
            return res.status(400).json({
                success: false,
                message: "Please provide valid dates in YYYY-MM-DD format!"
            });
        }

        if (start_date > end_date) {
            return res.status(400).json({
                success: false,
                message: "Start date cannot be after end date!"
            });
        }

        const [expenses] = await db.query(
            `SELECT *
             FROM expenses
             WHERE expense_date BETWEEN ? AND ?
             ORDER BY expense_date DESC`,
            [start_date, end_date]
        );

        res.status(200).json({
            success: true,
            message: "Expenses filtered successfully!",
            data: expenses
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to filter expenses",
            error: error.message
        });
    }
});


// GET: Expense Summary (Admin Only)
router.get("/summary", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const [summary] = await db.query(
            `SELECT
                COUNT(*) AS total_expenses,
                COALESCE(SUM(amount), 0) AS total_amount
             FROM expenses`
        );

        res.status(200).json({
            success: true,
            message: "Expense summary fetched successfully!",
            data: summary[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch expense summary",
            error: error.message
        });
    }
});


// GET: Single Expense (Admin Only)
router.get("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [expenses] = await db.query(
            `SELECT *
             FROM expenses
             WHERE id = ?`,
            [id]
        );

        if (expenses.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Expense details fetched successfully!",
            data: expenses[0]
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch expense details",
            error: error.message
        });
    }
});


// PUT: Update Expense (Admin Only)
router.put("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const {
            expense_title,
            category,
            amount,
            expense_date,
            description
        } = req.body;

        if (
            !expense_title ||
            category === undefined ||
            amount === undefined ||
            !expense_date
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide all expense details!"
            });
        }

        const validCategories = [
            "ingredients",
            "packaging",
            "delivery",
            "salary",
            "rent",
            "electricity",
            "other"
        ];

        if (!validCategories.includes(category)) {
            return res.status(400).json({
                success: false,
                message: "Invalid expense category!"
            });
        }

        if (
            !Number.isFinite(Number(amount)) ||
            Number(amount) <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Expense amount must be greater than zero!"
            });
        }

        const validDate =
            /^\d{4}-\d{2}-\d{2}$/.test(expense_date) &&
            !Number.isNaN(Date.parse(expense_date)) &&
            new Date(expense_date).toISOString().slice(0, 10) === expense_date;

        if (!validDate) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid date in YYYY-MM-DD format!"
            });
        }

        const [result] = await db.query(
            `UPDATE expenses
             SET expense_title = ?,
                 category = ?,
                 amount = ?,
                 expense_date = ?,
                 description = ?
             WHERE id = ?`,
            [
                expense_title.trim(),
                category,
                amount,
                expense_date,
                description || null,
                id
            ]
        );

        if (result.affectedRows === 0) {
            const [expenses] = await db.query(
                "SELECT id FROM expenses WHERE id = ?",
                [id]
            );

            if (expenses.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Expense not found!"
                });
            }
        }

        res.status(200).json({
            success: true,
            message: "Expense updated successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to update expense",
            error: error.message
        });
    }
});


// DELETE: Expense (Admin Only)
router.delete("/:id", authMiddleware, adminMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await db.query(
            "DELETE FROM expenses WHERE id = ?",
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Expense not found!"
            });
        }

        res.status(200).json({
            success: true,
            message: "Expense deleted successfully!"
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to delete expense",
            error: error.message
        });
    }
});

export default router;
