
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { rejectOperators } = require("./middlewares/validate");

const app = express();

const corsOptions = {
    origin: process.env.FRONTEND_URL,
    methods: ["GET", "POST", "DELETE", "PUT"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Block MongoDB operators such as {"$ne": null} in any request (NoSQL injection)
app.use(rejectOperators);

// Import routes
const authRouter = require("./routes/auth");
const userRouter = require("./routes/user");
const taskRoute = require("./routes/task");
const analyticsRoute = require("./routes/analytics");

// Health check / root route
app.get("/", (req, res) => {
    res.status(200).json({
        message: "Welcome to Task_Management!",
        frontend_url: process.env.FRONTEND_URL,
    });
});

// Application routes
app.use("/api/auth", authRouter);
app.use("/api/user", userRouter);
app.use("/api/task", taskRoute);
app.use("/api/analytics", analyticsRoute);

// Handle invalid routes
app.all("*", (req, res) => {
    res.status(404).json({
        error: "Invalid Route",
    });
});

// Central error handler
app.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    const statusCode = err.statusCode || err.status || 500;

    res.status(statusCode).json({
        message: err.message || "Something went wrong!",
    });
});

module.exports = app;
