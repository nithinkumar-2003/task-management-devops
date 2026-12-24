
require("dotenv").config();

const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");

let authToken;
let taskId;

const testEmail = `task-test-${Date.now()}@example.com`;

before(async () => {
    const uri = process.env.MONGODB_TEST_URI;

    if (!uri) {
        throw new Error("MONGODB_TEST_URI is not configured");
    }

    const parsedUri = new URL(uri);
    const databaseName = parsedUri.pathname.replace("/", "");

    if (
        !["localhost", "127.0.0.1"].includes(parsedUri.hostname) ||
        databaseName !== "task_management_test"
    ) {
        throw new Error("Unexpected test database configuration");
    }

    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();

    // Create a user specifically for these task tests.
    const registerResponse = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Task Test User",
            email: testEmail,
            password: "TestPassword@123",
        });

    if (registerResponse.statusCode !== 200) {
        throw new Error("Test user registration failed");
    }

    authToken = registerResponse.body.token;

    console.log("Task test database connected");
});

after(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
});

// 1. Create a task
test("POST /api/task/add should create a task", async () => {
    const response = await request(app)
        .post("/api/task/add")
        .set("Authorization", `Bearer ${authToken}`)
        .send({
            title: "Complete DevOps CI/CD project",
            priority: "High Priority",
            checklist: [
                {
                    name: "Configure Jenkins",
                    isDone: false,
                },
                {
                    name: "Integrate SonarQube",
                    isDone: false,
                },
            ],
        });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.message, "success");
    assert.equal(
        response.body.data.title,
        "Complete DevOps CI/CD project"
    );

    taskId = response.body.data._id;

    assert.ok(taskId);
});

// 2. Get a task by ID
test("GET /api/task/:id should retrieve a task", async () => {
    const response = await request(app)
        .get(`/api/task/${taskId}`);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data._id, taskId);
});

// 3. Get all tasks
test("GET /api/task/all should retrieve authenticated user's tasks", async () => {
    const response = await request(app)
        .get("/api/task/all")
        .set("Authorization", `Bearer ${authToken}`);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.message, "success");

    assert.ok(Array.isArray(response.body.data.todo));

    const createdTask = response.body.data.todo.find(
        (task) => task._id.toString() === taskId
    );

    assert.ok(createdTask, "Created task should appear in the to-do list");
});

// 4. Update a task
test("PUT /api/task/:id should update a task", async () => {
    const response = await request(app)
        .put(`/api/task/${taskId}`)
        .set("Authorization", `Bearer ${authToken}`)
        .send({
            title: "Complete AWS deployment",
            priority: "High Priority",
            assign: "",
            checklist: [
                {
                    name: "Configure Jenkins",
                    isDone: true,
                },
            ],
        });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.title, "Complete AWS deployment");
});

// 5. Change task category
test("PUT /api/task/category/:id should change task status", async () => {
    const response = await request(app)
        .put(`/api/task/category/${taskId}`)
        .set("Authorization", `Bearer ${authToken}`)
        .send({
            category: "done",
        });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.category, "done");
});

// 6. Delete a task
test("DELETE /api/task/:id should delete a task", async () => {
    const response = await request(app)
        .delete(`/api/task/${taskId}`)
        .set("Authorization", `Bearer ${authToken}`);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data._id, taskId);
});

// 7. Verify deleted task
test("GET /api/task/:id should return 404 after deletion", async () => {
    const response = await request(app)
        .get(`/api/task/${taskId}`);

    assert.equal(response.statusCode, 404);
    assert.equal(response.body.message, "Task Not Found");
});
