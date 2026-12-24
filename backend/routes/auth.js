const express = require("express");
const router = express.Router();
const authControllers = require("../controllers/auth");
const wrapAsync = require("../middlewares/wrapAsync");
const { validateBody } = require("../middlewares/validate");

router.post("/register", validateBody("register"), wrapAsync(authControllers.registerUser));
router.post("/login", validateBody("login"), wrapAsync(authControllers.loginUser));

module.exports = router;
