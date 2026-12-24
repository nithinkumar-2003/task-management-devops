const express = require("express");
const router = express.Router();
const userControllers = require("../controllers/user");
const wrapAsync = require("../middlewares/wrapAsync");
const { authorization } = require("../middlewares/authorization");
const { validateBody } = require("../middlewares/validate");

router.get("/profile", authorization, wrapAsync(userControllers.getAuthUser));
router.put("/update", authorization, validateBody("updateUser"), wrapAsync(userControllers.updateUser));
router.post("/board", authorization, validateBody("board"), wrapAsync(userControllers.updateBoard));

module.exports = router;
