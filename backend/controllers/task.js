const Task = require("../models/task");

const isOwner = (task, user) => task.userName.toString() === user._id.toString();
const isAssignee = (task, user) => Boolean(task.assign) && task.assign === user.email;

const getTask = async (req, res) => {
	const { id } = req.params;
	let task = await Task.findById(id);
	if (!task) {
		return res.status(404).send({ message: "Task Not Found" });
	}
	res.status(200).send({ message: "success", data: task });
};

const getAllTask = async (req, res) => {
	const daysAgo = (days) => new Date(new Date() - days * 24 * 3600000);
	let backlog = await Task.find({
		$or: [
			{
				$and: [
					{ userName: req.user._id },
					{ category: "backlog" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
			{
				$and: [
					{ assign: req.user.email },
					{ category: "backlog" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
		],
	}).populate({
		path: "userName",
		select: "name",
	});
	let todo = await Task.find({
		$or: [
			{
				$and: [
					{ userName: req.user._id },
					{ category: "to-do" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
			{
				$and: [
					{ assign: req.user.email },
					{ category: "to-do" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
		],
	}).populate({
		path: "userName",
		select: "name",
	});
	let inProgress = await Task.find({
		$or: [
			{
				$and: [
					{ userName: req.user._id },
					{ category: "in-progress" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
			{
				$and: [
					{ assign: req.user.email },
					{ category: "in-progress" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
		],
	}).populate({
		path: "userName",
		select: "name",
	});
	let done = await Task.find({
		$or: [
			{
				$and: [
					{ userName: req.user._id },
					{ category: "done" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
			{
				$and: [
					{ assign: req.user.email },
					{ category: "done" },
					{ createdAt: { $gte: daysAgo(req.query.days || 365) } },
				],
			},
		],
	}).populate({
		path: "userName",
		select: "name",
	});
	res.status(200).send({
		message: "success",
		data: { backlog, todo, inProgress, done },
	});
};

const addTask = async (req, res) => {
	let { title, priority, checklist, dueDate, assign } = req.body;
	let userName = req.user._id;
	let newTask = new Task({
		title,
		priority,
		checklist,
		dueDate,
		userName,
		assign,
	});
	let createTask = await newTask.save();
	let task = await Task.findById(createTask._id).populate({
		path: "userName",
		select: "name",
	});
	res.status(200).send({ message: "success", data: task });
};

const updateTask = async (req, res) => {
	let { title, priority, checklist, dueDate, assign } = req.body;
	const { id } = req.params;
	let oldTask = await Task.findById(id);
	if (!oldTask) {
		return res.status(404).send({ message: "Task Not Found" });
	}
	if (!isOwner(oldTask, req.user)) {
		return res.status(403).send({ message: "Only the task's creator can edit it" });
	}
	let updatedTask = await Task.findByIdAndUpdate(
		id,
		{ title, priority, checklist, dueDate, assign },
		{ new: true }
	).populate({
		path: "userName",
		select: "name",
	});
	if (
		(assign == "" && oldTask.assign == req.user.email) ||
		(assign != "" &&
			assign != req.user.email &&
			updatedTask.userName._id.toString() != req.user._id.toString())
	) {
		res.status(200).send({
			message: "success",
			data: updatedTask,
			removeAssignCategory: oldTask.category,
		});
	} else {
		res.status(200).send({ message: "success", data: updatedTask });
	}
};
const deleteTask = async (req, res) => {
	const { id } = req.params;
	const task = await Task.findById(id);
	if (!task) {
		return res.status(404).send({ message: "Task Not Found" });
	}
	if (!isOwner(task, req.user)) {
		return res.status(403).send({ message: "Only the task's creator can delete it" });
	}
	const deleteTask = await Task.findByIdAndDelete(id);
	res.status(200).send({ message: "success", data: deleteTask });
};

const updateCategory = async (req, res) => {
	const { id } = req.params;
	const { category } = req.body;
	const existingTask = await Task.findById(id);
	if (!existingTask) {
		return res.status(404).send({ message: "Task Not Found" });
	}
	if (!isOwner(existingTask, req.user) && !isAssignee(existingTask, req.user)) {
		return res.status(403).send({ message: "Only the task's creator or assignee can move it" });
	}
	let task = await Task.findByIdAndUpdate(
		id,
		{ category: category },
		{ new: true }
	).populate({
		path: "userName",
		select: "name",
	});

	res.status(200).send({
		message: "success",
		data: task,
	});
};

module.exports = {
	getTask,
	getAllTask,
	addTask,
	updateTask,
	deleteTask,
	updateCategory,
};
