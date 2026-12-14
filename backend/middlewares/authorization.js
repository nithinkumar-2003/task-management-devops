
const { getUserIdFromToken } = require("../config/jwtProvider");
const User = require("../models/user");
const wrapAsync = require("./wrapAsync");

const authorization = wrapAsync(async (req, res, next) => {
    const authHeader = req.headers.authorization;
    const [scheme, token] = authHeader?.split(" ") || [];

    // Check whether the Bearer token exists
    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({
            message: "Authentication token is required",
        });
    }

    let userId;

    // Verify JWT
    try {
        userId = getUserIdFromToken(token);
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token",
        });
    }

    // Find authenticated user
    const user = await User.findById(userId).select("-password");

    if (!user) {
        return res.status(401).json({
            message: "User not found",
        });
    }

    req.user = user;

    next();
});

module.exports = { authorization };
