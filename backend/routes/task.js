const express = require("express");
const router = express.Router();
const {
	getTask,
	getAllTask,
	addTask,
	updateTask,
	deleteTask,
	updateCategory,
} = require("../controllers/task");
const wrapAsync = require("../middlewares/wrapAsync");
const { authorization } = require("../middlewares/authorization");
const { validateBody, validateTaskId } = require("../middlewares/validate");

router.get("/all", authorization, wrapAsync(getAllTask));
router.get("/:id", validateTaskId, wrapAsync(getTask));
router.post("/add", authorization, validateBody("task"), wrapAsync(addTask));
router.put("/:id", authorization, validateTaskId, validateBody("task"), wrapAsync(updateTask));
router.delete("/:id", authorization, validateTaskId, wrapAsync(deleteTask));
router.put("/category/:id", authorization, validateTaskId, validateBody("category"), wrapAsync(updateCategory));

module.exports = router;
