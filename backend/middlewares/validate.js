const mongoose = require("mongoose");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PRIORITIES = ["High Priority", "Moderate Priority", "Low Priority"];
const CATEGORIES = ["backlog", "to-do", "in-progress", "done"];
const MAX_DEPTH = 10;

// True if any key in the value starts with "$" or contains ".", which MongoDB
// treats as query operators or nested paths (NoSQL injection).
function hasOperatorKey(value, depth = 0) {
    if (depth > MAX_DEPTH) {
        return true;
    }

    if (Array.isArray(value)) {
        return value.some((item) => hasOperatorKey(item, depth + 1));
    }

    if (value && typeof value === "object") {
        return Object.keys(value).some(
            (key) =>
                key.startsWith("$") ||
                key.includes(".") ||
                hasOperatorKey(value[key], depth + 1)
        );
    }

    return false;
}

// Sanitization: reject any request whose body, query or URL contains MongoDB operators.
const rejectOperators = (req, res, next) => {
    if (
        hasOperatorKey(req.body) ||
        hasOperatorKey(req.query) ||
        hasOperatorKey(req.params)
    ) {
        return res.status(400).json({ message: "Invalid input" });
    }

    next();
};

const isText = (value, min, max) =>
    typeof value === "string" &&
    value.trim().length >= min &&
    value.length <= max;

const isEmail = (value) =>
    typeof value === "string" &&
    value.length <= 254 &&
    EMAIL_PATTERN.test(value);

// Each rule returns an error message, or null when the input is valid.
const rules = {
    register: ({ name, email, password }) => {
        if (!isText(name, 1, 60)) return "Name must be 1-60 characters";
        if (!isEmail(email)) return "Invalid email format";
        if (!isText(password, 8, 128)) return "Password must be 8-128 characters";
        return null;
    },

    login: ({ email, password }) => {
        if (!isEmail(email)) return "Invalid email format";
        if (!isText(password, 1, 128)) return "Password is required";
        return null;
    },

    task: ({ title, priority, checklist, dueDate, assign }) => {
        if (!isText(title, 1, 200)) return "Title must be 1-200 characters";
        if (!PRIORITIES.includes(priority)) return "Invalid priority";

        if (!Array.isArray(checklist) || checklist.length > 50) {
            return "Checklist must be a list of up to 50 items";
        }

        const badItem = checklist.some(
            (item) =>
                !item ||
                typeof item !== "object" ||
                !isText(item.name, 1, 200) ||
                (item.isDone !== undefined && typeof item.isDone !== "boolean")
        );
        if (badItem) return "Each checklist item needs a name of 1-200 characters";

        const hasDueDate = dueDate !== undefined && dueDate !== null && dueDate !== "";
        if (hasDueDate && (typeof dueDate !== "string" || Number.isNaN(Date.parse(dueDate)))) {
            return "Invalid due date";
        }

        if (assign !== undefined && assign !== "" && !isEmail(assign)) {
            return "Assignee must be an email address";
        }

        return null;
    },

    category: ({ category }) =>
        CATEGORIES.includes(category) ? null : "Invalid category",

    updateUser: ({ name, email, oldPassword, newPassword }) => {
        if (!isText(name, 1, 60)) return "Name must be 1-60 characters";
        if (!isEmail(email)) return "Invalid email format";
        if (!isText(oldPassword, 1, 128)) return "Old password is required";
        if (!isText(newPassword, 8, 128)) return "New password must be 8-128 characters";
        return null;
    },

    board: ({ email }) => (isEmail(email) ? null : "Invalid email format"),
};

// Validation: check the request body against one of the rules above.
const validateBody = (ruleName) => (req, res, next) => {
    const error = rules[ruleName](req.body || {});

    if (error) {
        return res.status(400).json({ message: error });
    }

    next();
};

// An ID that is not a valid MongoDB ObjectId can never match a task.
const validateTaskId = (req, res, next) => {
    if (!mongoose.isValidObjectId(req.params.id) || !/^[0-9a-f]{24}$/i.test(req.params.id)) {
        return res.status(404).json({ message: "Task Not Found" });
    }

    next();
};

module.exports = { rejectOperators, validateBody, validateTaskId };
