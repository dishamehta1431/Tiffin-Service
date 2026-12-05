
import jwt from "jsonwebtoken";

// Authentication Middleware
const authMiddleware = (req, res, next) => {
    try {
        // Get Token from Request Header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied! Token is required."
            });
        }

        const token = authHeader.split(" ")[1];

        // Verify JWT Token
        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        // Store User Information
        req.user = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token!"
        });
    }
};

export default authMiddleware;
