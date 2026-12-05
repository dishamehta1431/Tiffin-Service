
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { connectDB } from "./config/db.js";

import categoryRoutes from "./routes/categoryRoutes.js";
import foodRoutes from "./routes/foodRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import subscriptionRoutes from "./routes/subscriptionRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import deliveryRoutes from "./routes/deliveryRoutes.js";
import expenseRoutes from "./routes/expenseRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import specialOrderRoutes from "./routes/specialOrderRoutes.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database Connection
connectDB();

// Category Routes
app.use("/api/categories", categoryRoutes);

// Food Routes
app.use("/api/foods", foodRoutes);

// Authentication Routes
app.use("/api/auth", authRoutes);

// User Management Routes
app.use("/api/users", userRoutes);

// Order Management Routes
app.use("/api/orders", orderRoutes);

// Payment Management Routes
app.use("/api/payments", paymentRoutes);

// Subscription Management Routes
app.use("/api/subscriptions", subscriptionRoutes);

// Reviews Routes
app.use("/api/reviews", reviewRoutes);

// Delivery Areas Routes
app.use("/api/delivery-areas", deliveryRoutes);

// Expense Management Routes
app.use("/api/expenses", expenseRoutes);

// Dashboard Routes
app.use("/api/dashboard", dashboardRoutes);

// Special Order Routes
app.use("/api/special-orders", specialOrderRoutes);

// Home API
app.get("/", (req, res) => {
    res.send("TiffinHub Backend API is running!");
});

// Start Server
app.listen(port, () => {
    console.log(`TiffinHub server is running on port ${port}`);
});
