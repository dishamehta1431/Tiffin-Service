const adminMiddleware = (req, res, next) => {
  try {
    // Check User Role
    if (!req.user || req.user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied! Admin only.",
      });
    }

    // Allow Admin
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Admin authorization failed!",
    });
  }
};

export default adminMiddleware;
