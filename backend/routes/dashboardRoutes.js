import express from "express";
import { db } from "../config/db.js";
import authMiddleware from "../middleware/authMiddleware.js";
import adminMiddleware from "../middleware/adminMiddleware.js";

const router = express.Router();

// 1. GET: Admin Dashboard Summary
router.get("/summary", authMiddleware, adminMiddleware, async (req, res) => {
  try {
    const [customers] = await db.query(
      "SELECT COUNT(*) AS total_customers FROM users WHERE role = 'customer'",
    );
    const [foods] = await db.query("SELECT COUNT(*) AS total_foods FROM foods");
    const [orders] = await db.query(
      "SELECT COUNT(*) AS total_orders FROM orders",
    );
    const [revenue] = await db.query(
      `SELECT COALESCE(SUM(final_amount), 0) AS total_revenue
       FROM orders WHERE payment_status = 'paid'`,
    );
    const [pendingOrders] = await db.query(
      "SELECT COUNT(*) AS pending_orders FROM orders WHERE order_status = 'placed'",
    );
    const [subscriptions] = await db.query(
      "SELECT COUNT(*) AS total_subscriptions FROM subscriptions",
    );
    const [expenses] = await db.query(
      "SELECT COALESCE(SUM(amount), 0) AS total_expenses FROM expenses",
    );

    res.status(200).json({
      success: true,
      message: "Dashboard summary fetched successfully!",
      data: {
        total_customers: customers[0].total_customers,
        total_foods: foods[0].total_foods,
        total_orders: orders[0].total_orders,
        total_revenue: revenue[0].total_revenue,
        pending_orders: pendingOrders[0].pending_orders,
        total_subscriptions: subscriptions[0].total_subscriptions,
        total_expenses: expenses[0].total_expenses,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard summary",
      error: error.message,
    });
  }
});

// 2. GET: Dashboard Order Statistics
router.get(
  "/order-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'placed' THEN 1 ELSE 0 END), 0) AS placed_orders,
        COALESCE(SUM(CASE WHEN order_status = 'confirmed' THEN 1 ELSE 0 END), 0) AS confirmed_orders,
        COALESCE(SUM(CASE WHEN order_status = 'preparing' THEN 1 ELSE 0 END), 0) AS preparing_orders,
        COALESCE(SUM(CASE WHEN order_status = 'out_for_delivery' THEN 1 ELSE 0 END), 0) AS out_for_delivery_orders,
        COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_orders,
        COALESCE(SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders
       FROM orders`,
      );

      res.status(200).json({
        success: true,
        message: "Order statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch order statistics",
        error: error.message,
      });
    }
  },
);

// 3. GET: Monthly Revenue Report
router.get(
  "/monthly-revenue",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [revenue] = await db.query(
        `SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total_orders,
        COALESCE(SUM(final_amount), 0) AS monthly_revenue
       FROM orders
       WHERE payment_status = 'paid'
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly revenue report fetched successfully!",
        data: revenue,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly revenue report",
        error: error.message,
      });
    }
  },
);

// 4. GET: Recent Orders
router.get(
  "/recent-orders",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT
        orders.id,
        orders.order_number,
        users.full_name AS customer_name,
        orders.total_amount,
        orders.final_amount,
        orders.payment_status,
        orders.order_status,
        orders.created_at
       FROM orders
       INNER JOIN users ON orders.user_id = users.id
       ORDER BY orders.created_at DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Recent orders fetched successfully!",
        data: orders,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch recent orders",
        error: error.message,
      });
    }
  },
);

// 5. GET: Top Selling Foods
router.get(
  "/top-selling-foods",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [foods] = await db.query(
        `SELECT
        foods.id,
        foods.food_name,
        COALESCE(SUM(order_items.quantity), 0) AS total_quantity_sold,
        COUNT(DISTINCT order_items.order_id) AS total_orders,
        COALESCE(SUM(order_items.subtotal), 0) AS total_sales
       FROM order_items
       INNER JOIN foods ON order_items.food_id = foods.id
       INNER JOIN orders ON order_items.order_id = orders.id
       WHERE orders.order_status != 'cancelled'
       GROUP BY foods.id, foods.food_name
       ORDER BY total_quantity_sold DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Top selling foods fetched successfully!",
        data: foods,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch top selling foods",
        error: error.message,
      });
    }
  },
);

// 6. GET: Monthly Orders Report
router.get(
  "/monthly-orders",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_orders,
        COALESCE(SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
        COALESCE(SUM(CASE WHEN order_status IN ('placed', 'confirmed', 'preparing', 'out_for_delivery') THEN 1 ELSE 0 END), 0) AS pending_orders
       FROM orders
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly orders report fetched successfully!",
        data: orders,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly orders report",
        error: error.message,
      });
    }
  },
);

// 7. GET: Revenue vs Expenses
router.get(
  "/financial-summary",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [revenue] = await db.query(
        `SELECT COALESCE(SUM(final_amount), 0) AS total_revenue
       FROM orders WHERE payment_status = 'paid'`,
      );
      const [expenses] = await db.query(
        "SELECT COALESCE(SUM(amount), 0) AS total_expenses FROM expenses",
      );

      const totalRevenue = Number(revenue[0].total_revenue);
      const totalExpenses = Number(expenses[0].total_expenses);
      const netProfit = totalRevenue - totalExpenses;

      res.status(200).json({
        success: true,
        message: "Financial summary fetched successfully!",
        data: {
          total_revenue: totalRevenue.toFixed(2),
          total_expenses: totalExpenses.toFixed(2),
          net_profit: netProfit.toFixed(2),
          financial_status: netProfit >= 0 ? "profit" : "loss",
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch financial summary",
        error: error.message,
      });
    }
  },
);

// 8. GET: Customer Statistics
router.get(
  "/customer-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [totalCustomers] = await db.query(
        "SELECT COUNT(*) AS total_customers FROM users WHERE role = 'customer'",
      );
      const [monthlyCustomers] = await db.query(
        `SELECT COUNT(*) AS new_customers_this_month
       FROM users
       WHERE role = 'customer'
       AND YEAR(created_at) = YEAR(CURRENT_DATE())
       AND MONTH(created_at) = MONTH(CURRENT_DATE())`,
      );
      const [todayCustomers] = await db.query(
        `SELECT COUNT(*) AS new_customers_today
       FROM users
       WHERE role = 'customer'
       AND DATE(created_at) = CURRENT_DATE()`,
      );

      res.status(200).json({
        success: true,
        message: "Customer statistics fetched successfully!",
        data: {
          total_customers: totalCustomers[0].total_customers,
          new_customers_this_month:
            monthlyCustomers[0].new_customers_this_month,
          new_customers_today: todayCustomers[0].new_customers_today,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch customer statistics",
        error: error.message,
      });
    }
  },
);

// 9. GET: Food Statistics
router.get(
  "/food-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_foods,
        COALESCE(SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END), 0) AS available_foods,
        COALESCE(SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END), 0) AS unavailable_foods,
        COALESCE(SUM(CASE WHEN food_type = 'veg' THEN 1 ELSE 0 END), 0) AS veg_foods,
        COALESCE(SUM(CASE WHEN food_type = 'non-veg' THEN 1 ELSE 0 END), 0) AS non_veg_foods,
        COALESCE(SUM(CASE WHEN food_type = 'jain' THEN 1 ELSE 0 END), 0) AS jain_foods
       FROM foods`,
      );

      const data = statistics[0];

      res.status(200).json({
        success: true,
        message: "Food statistics fetched successfully!",
        data: {
          total_foods: Number(data.total_foods),
          available_foods: Number(data.available_foods),
          unavailable_foods: Number(data.unavailable_foods),
          veg_foods: Number(data.veg_foods),
          non_veg_foods: Number(data.non_veg_foods),
          jain_foods: Number(data.jain_foods),
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch food statistics",
        error: error.message,
      });
    }
  },
);

// 10. GET: Subscription Statistics
router.get(
  "/subscription-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'paused' THEN 1 ELSE 0 END), 0) AS paused_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_subscriptions
       FROM subscriptions`,
      );

      res.status(200).json({
        success: true,
        message: "Subscription statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch subscription statistics",
        error: error.message,
      });
    }
  },
);

// 11. GET: Payment Statistics
router.get(
  "/payment-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'success' THEN 1 ELSE 0 END), 0) AS successful_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'refunded' THEN 1 ELSE 0 END), 0) AS refunded_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'success' THEN amount ELSE 0 END), 0) AS successful_amount
       FROM payments`,
      );

      res.status(200).json({
        success: true,
        message: "Payment statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch payment statistics",
        error: error.message,
      });
    }
  },
);

// 12. GET: Delivery Statistics
router.get(
  "/delivery-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_areas,
        COALESCE(SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END), 0) AS available_areas,
        COALESCE(SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END), 0) AS unavailable_areas,
        COUNT(DISTINCT pincode) AS total_pincodes
       FROM delivery_areas`,
      );

      res.status(200).json({
        success: true,
        message: "Delivery statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch delivery statistics",
        error: error.message,
      });
    }
  },
);

// 13. GET: Expense Statistics
router.get(
  "/expense-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_expenses,
        COALESCE(SUM(amount), 0) AS total_amount,
        COALESCE(AVG(amount), 0) AS average_expense,
        COALESCE(MAX(amount), 0) AS highest_expense,
        COALESCE(MIN(amount), 0) AS lowest_expense
       FROM expenses`,
      );

      res.status(200).json({
        success: true,
        message: "Expense statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch expense statistics",
        error: error.message,
      });
    }
  },
);

// 14. GET: Today's Overview
router.get(
  "/today-overview",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(final_amount), 0) AS total_order_amount
       FROM orders
       WHERE DATE(created_at) = CURRENT_DATE()`,
      );

      const [customers] = await db.query(
        `SELECT COUNT(*) AS new_customers
       FROM users
       WHERE role = 'customer'
       AND DATE(created_at) = CURRENT_DATE()`,
      );

      const [expenses] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_expenses
       FROM expenses
       WHERE expense_date = CURRENT_DATE()`,
      );

      const [payments] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_revenue
       FROM payments
       WHERE payment_status = 'success'
       AND DATE(payment_date) = CURRENT_DATE()`,
      );

      res.status(200).json({
        success: true,
        message: "Today's overview fetched successfully!",
        data: {
          total_orders: orders[0].total_orders,
          total_order_amount: orders[0].total_order_amount,
          new_customers: customers[0].new_customers,
          total_expenses: expenses[0].total_expenses,
          total_revenue: payments[0].total_revenue,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch today's overview",
        error: error.message,
      });
    }
  },
);

// 15. GET: Weekly Overview
router.get(
  "/weekly-overview",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT COUNT(*) AS total_orders,
        COALESCE(SUM(final_amount), 0) AS total_amount
       FROM orders
       WHERE created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 DAY)`,
      );

      const [customers] = await db.query(
        `SELECT COUNT(*) AS new_customers
       FROM users
       WHERE role = 'customer'
       AND created_at >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 DAY)`,
      );

      const [expenses] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_expenses
       FROM expenses
       WHERE expense_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 DAY)`,
      );

      const [payments] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_revenue
       FROM payments
       WHERE payment_status = 'success'
       AND payment_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 6 DAY)`,
      );

      res.status(200).json({
        success: true,
        message: "Weekly overview fetched successfully!",
        data: {
          total_orders: orders[0].total_orders,
          total_order_amount: orders[0].total_amount,
          new_customers: customers[0].new_customers,
          total_expenses: expenses[0].total_expenses,
          total_revenue: payments[0].total_revenue,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch weekly overview",
        error: error.message,
      });
    }
  },
);

// 16. GET: Yearly Overview
router.get(
  "/yearly-overview",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT COUNT(*) AS total_orders,
        COALESCE(SUM(final_amount), 0) AS total_amount
       FROM orders
       WHERE YEAR(created_at) = YEAR(CURRENT_DATE())`,
      );

      const [customers] = await db.query(
        `SELECT COUNT(*) AS new_customers
       FROM users
       WHERE role = 'customer'
       AND YEAR(created_at) = YEAR(CURRENT_DATE())`,
      );

      const [expenses] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_expenses
       FROM expenses
       WHERE YEAR(expense_date) = YEAR(CURRENT_DATE())`,
      );

      const [payments] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_revenue
       FROM payments
       WHERE payment_status = 'success'
       AND YEAR(payment_date) = YEAR(CURRENT_DATE())`,
      );

      res.status(200).json({
        success: true,
        message: "Yearly overview fetched successfully!",
        data: {
          total_orders: orders[0].total_orders,
          total_order_amount: orders[0].total_amount,
          new_customers: customers[0].new_customers,
          total_expenses: expenses[0].total_expenses,
          total_revenue: payments[0].total_revenue,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch yearly overview",
        error: error.message,
      });
    }
  },
);

// 17. GET: Order Status Summary
router.get(
  "/order-status-summary",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        order_status,
        COUNT(*) AS total_orders,
        COALESCE(SUM(final_amount), 0) AS total_amount
       FROM orders
       GROUP BY order_status
       ORDER BY total_orders DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Order status summary fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch order status summary",
        error: error.message,
      });
    }
  },
);

// 18. GET: Recent Customers
router.get(
  "/recent-customers",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [customers] = await db.query(
        `SELECT
        id,
        full_name,
        email,
        phone,
        created_at
       FROM users
       WHERE role = 'customer'
       ORDER BY created_at DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Recent customers fetched successfully!",
        data: customers,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch recent customers",
        error: error.message,
      });
    }
  },
);

// 19. GET: Recent Payments
router.get(
  "/recent-payments",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [payments] = await db.query(
        `SELECT
        payments.id,
        payments.order_id,
        payments.subscription_id,
        users.full_name AS customer_name,
        payments.amount,
        payments.payment_method,
        payments.payment_status,
        payments.transaction_id,
        payments.payment_date
       FROM payments
       INNER JOIN users ON payments.user_id = users.id
       ORDER BY payments.payment_date DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Recent payments fetched successfully!",
        data: payments,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch recent payments",
        error: error.message,
      });
    }
  },
);

// 20. GET: Recent Subscriptions
router.get(
  "/recent-subscriptions",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [subscriptions] = await db.query(
        `SELECT
        subscriptions.id AS subscription_id,
        users.full_name AS customer_name,
        subscriptions.plan_name,
        subscriptions.plan_type,
        subscriptions.meal_type,
        subscriptions.start_date,
        subscriptions.end_date,
        subscriptions.total_amount,
        subscriptions.status,
        subscriptions.created_at
       FROM subscriptions
       INNER JOIN users ON subscriptions.user_id = users.id
       ORDER BY subscriptions.created_at DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Recent subscriptions fetched successfully!",
        data: subscriptions,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch recent subscriptions",
        error: error.message,
      });
    }
  },
);

// 21. GET: Recent Reviews
router.get(
  "/recent-reviews",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [reviews] = await db.query(
        `SELECT
        reviews.id AS review_id,
        users.full_name AS customer_name,
        foods.food_name,
        reviews.rating,
        reviews.review_text,
        reviews.status,
        reviews.created_at
       FROM reviews
       INNER JOIN users ON reviews.user_id = users.id
       LEFT JOIN foods ON reviews.food_id = foods.id
       ORDER BY reviews.created_at DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Recent reviews fetched successfully!",
        data: reviews,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch recent reviews",
        error: error.message,
      });
    }
  },
);

// 22. GET: Monthly Expenses
router.get(
  "/monthly-expenses",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [expenses] = await db.query(
        `SELECT
        DATE_FORMAT(expense_date, '%Y-%m') AS month,
        COUNT(*) AS total_expenses,
        COALESCE(SUM(amount), 0) AS total_amount
       FROM expenses
       GROUP BY DATE_FORMAT(expense_date, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly expenses fetched successfully!",
        data: expenses,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly expenses",
        error: error.message,
      });
    }
  },
);

// 23. GET: Monthly Customers
router.get(
  "/monthly-customers",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [customers] = await db.query(
        `SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total_customers
       FROM users
       WHERE role = 'customer'
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly customers fetched successfully!",
        data: customers,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly customers",
        error: error.message,
      });
    }
  },
);

// 24. GET: Monthly Subscriptions
router.get(
  "/monthly-subscriptions",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [subscriptions] = await db.query(
        `SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END), 0) AS active_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_subscriptions,
        COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_subscriptions,
        COALESCE(SUM(total_amount), 0) AS total_amount
       FROM subscriptions
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly subscriptions fetched successfully!",
        data: subscriptions,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly subscriptions",
        error: error.message,
      });
    }
  },
);

// 25. GET: Monthly Payments
router.get(
  "/monthly-payments",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [payments] = await db.query(
        `SELECT
        DATE_FORMAT(payment_date, '%Y-%m') AS month,
        COUNT(*) AS total_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'success' THEN 1 ELSE 0 END), 0) AS successful_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'failed' THEN 1 ELSE 0 END), 0) AS failed_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'success' THEN amount ELSE 0 END), 0) AS total_revenue
       FROM payments
       GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly payments fetched successfully!",
        data: payments,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly payments",
        error: error.message,
      });
    }
  },
);

// 26. GET: Monthly Order Status
router.get(
  "/monthly-order-status",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT
        DATE_FORMAT(created_at, '%Y-%m') AS month,
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'placed' THEN 1 ELSE 0 END), 0) AS placed_orders,
        COALESCE(SUM(CASE WHEN order_status = 'confirmed' THEN 1 ELSE 0 END), 0) AS confirmed_orders,
        COALESCE(SUM(CASE WHEN order_status = 'preparing' THEN 1 ELSE 0 END), 0) AS preparing_orders,
        COALESCE(SUM(CASE WHEN order_status = 'out_for_delivery' THEN 1 ELSE 0 END), 0) AS out_for_delivery_orders,
        COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_orders,
        COALESCE(SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders
       FROM orders
       GROUP BY DATE_FORMAT(created_at, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly order status fetched successfully!",
        data: orders,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly order status",
        error: error.message,
      });
    }
  },
);

// 27. GET: Top Customers
router.get(
  "/top-customers",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [customers] = await db.query(
        `SELECT
        users.id AS customer_id,
        users.full_name,
        users.email,
        COUNT(orders.id) AS total_orders,
        COALESCE(SUM(orders.final_amount), 0) AS total_spent
       FROM users
       INNER JOIN orders ON users.id = orders.user_id
       WHERE users.role = 'customer'
       AND orders.order_status != 'cancelled'
       GROUP BY users.id, users.full_name, users.email
       ORDER BY total_spent DESC
       LIMIT 5`,
      );

      res.status(200).json({
        success: true,
        message: "Top customers fetched successfully!",
        data: customers,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch top customers",
        error: error.message,
      });
    }
  },
);

// 28. GET: Revenue By Payment Method
router.get(
  "/revenue-by-payment-method",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [revenue] = await db.query(
        `SELECT
        payment_method,
        COUNT(*) AS total_payments,
        COALESCE(SUM(amount), 0) AS total_revenue
       FROM payments
       WHERE payment_status = 'success'
       GROUP BY payment_method
       ORDER BY total_revenue DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Revenue by payment method fetched successfully!",
        data: revenue,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch revenue by payment method",
        error: error.message,
      });
    }
  },
);

// 29. GET: Food Category Statistics
router.get(
  "/food-category-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [categories] = await db.query(
        `SELECT
        food_categories.id AS category_id,
        food_categories.category_name,
        COUNT(foods.id) AS total_foods,
        COALESCE(SUM(CASE WHEN foods.is_available = 1 THEN 1 ELSE 0 END), 0) AS available_foods,
        COALESCE(SUM(CASE WHEN foods.is_available = 0 THEN 1 ELSE 0 END), 0) AS unavailable_foods
       FROM food_categories
       LEFT JOIN foods ON food_categories.id = foods.category_id
       GROUP BY food_categories.id, food_categories.category_name
       ORDER BY total_foods DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Food category statistics fetched successfully!",
        data: categories,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch food category statistics",
        error: error.message,
      });
    }
  },
);

// 30. GET: Order Payment Statistics
router.get(
  "/order-payment-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        payment_status,
        COUNT(*) AS total_orders,
        COALESCE(SUM(final_amount), 0) AS total_amount
       FROM orders
       GROUP BY payment_status
       ORDER BY total_orders DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Order payment statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch order payment statistics",
        error: error.message,
      });
    }
  },
);

// 31. GET: Daily Revenue
router.get(
  "/daily-revenue",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [revenue] = await db.query(
        `SELECT
        DATE(payment_date) AS date,
        COUNT(*) AS total_payments,
        COALESCE(SUM(amount), 0) AS daily_revenue
       FROM payments
       WHERE payment_status = 'success'
       GROUP BY DATE(payment_date)
       ORDER BY date DESC
       LIMIT 7`,
      );

      res.status(200).json({
        success: true,
        message: "Daily revenue fetched successfully!",
        data: revenue,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch daily revenue",
        error: error.message,
      });
    }
  },
);

// 32. GET: Monthly Revenue Growth
router.get(
  "/monthly-revenue-growth",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [revenue] = await db.query(
        `SELECT
        DATE_FORMAT(payment_date, '%Y-%m') AS month,
        COALESCE(SUM(amount), 0) AS monthly_revenue
       FROM payments
       WHERE payment_status = 'success'
       GROUP BY DATE_FORMAT(payment_date, '%Y-%m')
       ORDER BY month DESC
       LIMIT 6`,
      );

      const result = revenue.map((item, index) => {
        const currentRevenue = Number(item.monthly_revenue);
        const previousRevenue = revenue[index + 1]
          ? Number(revenue[index + 1].monthly_revenue)
          : null;

        let growthPercentage = null;

        if (previousRevenue !== null && previousRevenue !== 0) {
          growthPercentage =
            ((currentRevenue - previousRevenue) / previousRevenue) * 100;
        }

        return {
          month: item.month,
          monthly_revenue: currentRevenue.toFixed(2),
          growth_percentage:
            growthPercentage === null ? null : growthPercentage.toFixed(2),
        };
      });

      res.status(200).json({
        success: true,
        message: "Monthly revenue growth fetched successfully!",
        data: result,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly revenue growth",
        error: error.message,
      });
    }
  },
);

// 33. GET: Order Cancellation Statistics
router.get(
  "/order-cancellation-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
        COALESCE(SUM(CASE WHEN order_status != 'cancelled' THEN 1 ELSE 0 END), 0) AS active_orders,
        COALESCE(SUM(CASE WHEN order_status = 'cancelled' THEN final_amount ELSE 0 END), 0) AS cancelled_order_amount
       FROM orders`,
      );

      res.status(200).json({
        success: true,
        message: "Order cancellation statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch order cancellation statistics",
        error: error.message,
      });
    }
  },
);

// 34. GET: Average Order Value
router.get(
  "/average-order-value",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_orders,
        COALESCE(AVG(final_amount), 0) AS average_order_value,
        COALESCE(MIN(final_amount), 0) AS minimum_order_value,
        COALESCE(MAX(final_amount), 0) AS maximum_order_value
       FROM orders
       WHERE order_status != 'cancelled'`,
      );

      res.status(200).json({
        success: true,
        message: "Average order value fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch average order value",
        error: error.message,
      });
    }
  },
);

// 35. GET: Today's Orders and Revenue
router.get(
  "/today-orders-revenue",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_orders,
        COALESCE(SUM(CASE WHEN order_status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_orders,
        COALESCE(SUM(CASE WHEN payment_status = 'paid' AND order_status != 'cancelled' THEN final_amount ELSE 0 END), 0) AS today_revenue
       FROM orders
       WHERE DATE(created_at) = CURRENT_DATE()`,
      );

      res.status(200).json({
        success: true,
        message: "Today's orders and revenue fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch today's orders and revenue",
        error: error.message,
      });
    }
  },
);

// 36. GET: Food Type Statistics
router.get(
  "/food-type-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        food_type,
        COUNT(*) AS total_foods,
        COALESCE(SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END), 0) AS available_foods,
        COALESCE(SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END), 0) AS unavailable_foods
       FROM foods
       GROUP BY food_type
       ORDER BY total_foods DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Food type statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch food type statistics",
        error: error.message,
      });
    }
  },
);

// 37. GET: Delivery Area Statistics
router.get(
  "/delivery-area-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_areas,
        COALESCE(SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END), 0) AS available_areas,
        COALESCE(SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END), 0) AS unavailable_areas,
        COUNT(DISTINCT pincode) AS total_pincodes
       FROM delivery_areas`,
      );

      res.status(200).json({
        success: true,
        message: "Delivery area statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch delivery area statistics",
        error: error.message,
      });
    }
  },
);

// 38. GET: Customer Order Statistics
router.get(
  "/customer-order-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(DISTINCT CASE WHEN order_status != 'cancelled' THEN user_id END) AS customers_with_orders,
        COUNT(DISTINCT CASE WHEN order_status != 'cancelled' THEN user_id END) AS active_customers,
        COUNT(DISTINCT CASE WHEN order_status != 'cancelled' THEN user_id END) AS total_customers_with_orders,
        COUNT(CASE WHEN order_status != 'cancelled' THEN id END) AS total_orders
       FROM orders`,
      );

      const [repeatCustomers] = await db.query(
        `SELECT COUNT(*) AS repeat_customers
       FROM (
         SELECT user_id
         FROM orders
         WHERE order_status != 'cancelled'
         GROUP BY user_id
         HAVING COUNT(*) > 1
       ) AS customer_orders`,
      );

      const [oneTimeCustomers] = await db.query(
        `SELECT COUNT(*) AS one_time_customers
       FROM (
         SELECT user_id
         FROM orders
         WHERE order_status != 'cancelled'
         GROUP BY user_id
         HAVING COUNT(*) = 1
       ) AS customer_orders`,
      );

      res.status(200).json({
        success: true,
        message: "Customer order statistics fetched successfully!",
        data: {
          ...statistics[0],
          repeat_customers: repeatCustomers[0].repeat_customers,
          one_time_customers: oneTimeCustomers[0].one_time_customers,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch customer order statistics",
        error: error.message,
      });
    }
  },
);

// 39. GET: Subscription Revenue Statistics
router.get(
  "/subscription-revenue-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_subscriptions,
        COALESCE(SUM(total_amount), 0) AS total_subscription_amount,
        COALESCE(SUM(CASE WHEN status = 'active' THEN total_amount ELSE 0 END), 0) AS active_subscription_amount,
        COALESCE(SUM(CASE WHEN status = 'pending' THEN total_amount ELSE 0 END), 0) AS pending_subscription_amount,
        COALESCE(SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_subscriptions
       FROM subscriptions`,
      );

      res.status(200).json({
        success: true,
        message: "Subscription revenue statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch subscription revenue statistics",
        error: error.message,
      });
    }
  },
);

// 40. GET: Order Delivery Performance
router.get(
  "/order-delivery-performance",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_orders,
        COALESCE(SUM(CASE WHEN order_status = 'delivered' THEN 1 ELSE 0 END), 0) AS delivered_orders,
        COALESCE(SUM(CASE WHEN order_status = 'out_for_delivery' THEN 1 ELSE 0 END), 0) AS out_for_delivery_orders,
        COALESCE(SUM(CASE WHEN order_status = 'preparing' THEN 1 ELSE 0 END), 0) AS preparing_orders,
        COALESCE(SUM(CASE WHEN order_status = 'confirmed' THEN 1 ELSE 0 END), 0) AS confirmed_orders
       FROM orders
       WHERE order_status != 'cancelled'`,
      );

      res.status(200).json({
        success: true,
        message: "Order delivery performance fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch order delivery performance",
        error: error.message,
      });
    }
  },
);

// 41. GET: Food Price Statistics
router.get(
  "/food-price-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_foods,
        COALESCE(AVG(price), 0) AS average_price,
        COALESCE(MIN(price), 0) AS minimum_price,
        COALESCE(MAX(price), 0) AS maximum_price,
        COALESCE(SUM(price), 0) AS total_price
       FROM foods`,
      );

      res.status(200).json({
        success: true,
        message: "Food price statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch food price statistics",
        error: error.message,
      });
    }
  },
);

// 42. GET: Order Items Statistics
router.get(
  "/order-items-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(order_items.id) AS total_order_items,
        COALESCE(SUM(order_items.quantity), 0) AS total_quantity_sold,
        COUNT(DISTINCT order_items.food_id) AS unique_foods_ordered,
        COALESCE(SUM(order_items.subtotal), 0) AS total_sales
       FROM order_items
       INNER JOIN orders ON order_items.order_id = orders.id
       WHERE orders.order_status != 'cancelled'`,
      );

      res.status(200).json({
        success: true,
        message: "Order items statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch order items statistics",
        error: error.message,
      });
    }
  },
);

// 43. GET: Expense Category Statistics
router.get(
  "/expense-category-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        category,
        COUNT(*) AS total_expenses,
        COALESCE(SUM(amount), 0) AS total_amount
       FROM expenses
       GROUP BY category
       ORDER BY total_amount DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Expense category statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch expense category statistics",
        error: error.message,
      });
    }
  },
);

// 44. GET: Customer Registration Statistics
router.get(
  "/customer-registration-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(CASE WHEN role = 'customer' THEN 1 END) AS total_customers,
        COUNT(CASE WHEN role = 'customer' AND DATE(created_at) = CURRENT_DATE() THEN 1 END) AS today_customers,
        COUNT(CASE WHEN role = 'customer' AND YEAR(created_at) = YEAR(CURRENT_DATE()) AND MONTH(created_at) = MONTH(CURRENT_DATE()) THEN 1 END) AS monthly_customers,
        COUNT(CASE WHEN role = 'admin' THEN 1 END) AS total_admins
       FROM users`,
      );

      res.status(200).json({
        success: true,
        message: "Customer registration statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch customer registration statistics",
        error: error.message,
      });
    }
  },
);

// 45. GET: Subscription Plan Statistics
router.get(
  "/subscription-plan-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        plan_type,
        meal_type,
        COUNT(*) AS total_subscriptions,
        COALESCE(SUM(total_amount), 0) AS total_amount
       FROM subscriptions
       GROUP BY plan_type, meal_type
       ORDER BY total_subscriptions DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Subscription plan statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch subscription plan statistics",
        error: error.message,
      });
    }
  },
);

// 46. GET: Payment Method Statistics
router.get(
  "/payment-method-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        payment_method,
        COUNT(*) AS total_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'success' THEN 1 ELSE 0 END), 0) AS successful_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'pending' THEN 1 ELSE 0 END), 0) AS pending_payments,
        COALESCE(SUM(CASE WHEN payment_status = 'success' THEN amount ELSE 0 END), 0) AS total_revenue
       FROM payments
       GROUP BY payment_method
       ORDER BY total_revenue DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Payment method statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch payment method statistics",
        error: error.message,
      });
    }
  },
);

// 47. GET: Monthly Order Items Statistics
router.get(
  "/monthly-order-items-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        DATE_FORMAT(orders.created_at, '%Y-%m') AS month,
        COUNT(order_items.id) AS total_order_items,
        COALESCE(SUM(order_items.quantity), 0) AS total_quantity,
        COUNT(DISTINCT order_items.food_id) AS unique_foods,
        COALESCE(SUM(order_items.subtotal), 0) AS total_sales
       FROM order_items
       INNER JOIN orders ON order_items.order_id = orders.id
       WHERE orders.order_status != 'cancelled'
       GROUP BY DATE_FORMAT(orders.created_at, '%Y-%m')
       ORDER BY month DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Monthly order items statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch monthly order items statistics",
        error: error.message,
      });
    }
  },
);

// 48. GET: Customer Spending Statistics
router.get(
  "/customer-spending-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        users.id AS customer_id,
        users.full_name,
        users.email,
        COUNT(orders.id) AS total_orders,
        COALESCE(SUM(orders.final_amount), 0) AS total_spent,
        COALESCE(AVG(orders.final_amount), 0) AS average_order_value
       FROM users
       INNER JOIN orders ON users.id = orders.user_id
       WHERE users.role = 'customer'
       AND orders.order_status != 'cancelled'
       GROUP BY users.id, users.full_name, users.email
       ORDER BY total_spent DESC`,
      );

      res.status(200).json({
        success: true,
        message: "Customer spending statistics fetched successfully!",
        data: statistics,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch customer spending statistics",
        error: error.message,
      });
    }
  },
);

// 49. GET: Food Availability Statistics
router.get(
  "/food-availability-statistics",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [statistics] = await db.query(
        `SELECT
        COUNT(*) AS total_foods,
        COALESCE(SUM(CASE WHEN is_available = 1 THEN 1 ELSE 0 END), 0) AS available_foods,
        COALESCE(SUM(CASE WHEN is_available = 0 THEN 1 ELSE 0 END), 0) AS unavailable_foods,
        COALESCE(SUM(CASE WHEN food_type = 'veg' AND is_available = 1 THEN 1 ELSE 0 END), 0) AS available_veg_foods,
        COALESCE(SUM(CASE WHEN food_type = 'non-veg' AND is_available = 1 THEN 1 ELSE 0 END), 0) AS available_non_veg_foods,
        COALESCE(SUM(CASE WHEN food_type = 'jain' AND is_available = 1 THEN 1 ELSE 0 END), 0) AS available_jain_foods
       FROM foods`,
      );

      res.status(200).json({
        success: true,
        message: "Food availability statistics fetched successfully!",
        data: statistics[0],
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch food availability statistics",
        error: error.message,
      });
    }
  },
);

// 50. GET: Overall Business Performance
router.get(
  "/business-performance",
  authMiddleware,
  adminMiddleware,
  async (req, res) => {
    try {
      const [orders] = await db.query(
        `SELECT COUNT(*) AS total_orders
       FROM orders`,
      );

      const [customers] = await db.query(
        `SELECT COUNT(*) AS total_customers
       FROM users
       WHERE role = 'customer'`,
      );

      const [foods] = await db.query(
        `SELECT COUNT(*) AS total_foods
       FROM foods`,
      );

      const [revenue] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_revenue
       FROM payments
       WHERE payment_status = 'success'`,
      );

      const [expenses] = await db.query(
        `SELECT COALESCE(SUM(amount), 0) AS total_expenses
       FROM expenses`,
      );

      const [subscriptions] = await db.query(
        `SELECT COUNT(*) AS total_subscriptions
       FROM subscriptions`,
      );

      const totalRevenue = Number(revenue[0].total_revenue);
      const totalExpenses = Number(expenses[0].total_expenses);

      res.status(200).json({
        success: true,
        message: "Business performance fetched successfully!",
        data: {
          total_orders: orders[0].total_orders,
          total_customers: customers[0].total_customers,
          total_foods: foods[0].total_foods,
          total_revenue: totalRevenue.toFixed(2),
          total_expenses: totalExpenses.toFixed(2),
          net_profit: (totalRevenue - totalExpenses).toFixed(2),
          total_subscriptions: subscriptions[0].total_subscriptions,
        },
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Failed to fetch business performance",
        error: error.message,
      });
    }
  },
);

// Export Router
export default router;
