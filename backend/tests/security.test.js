require("dotenv").config();

const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");

const stamp = Date.now();
const users = {
    owner: { name: "Owner", email: `owner-${stamp}@example.com`, password: "OwnerPass@123" },
    other: { name: "Other", email: `other-${stamp}@example.com`, password: "OtherPass@123" },
    assignee: { name: "Assignee", email: `assignee-${stamp}@example.com`, password: "AssignPass@123" },
};
const tokens = {};
let taskId;

const validTask = (overrides = {}) => ({
    title: `Security test task ${stamp}`,
    priority: "High Priority",
    checklist: [{ name: "First step", isDone: false }],
    assign: users.assignee.email,
    ...overrides,
});

const as = (who) => ({ Authorization: `Bearer ${tokens[who]}` });

before(async () => {
    const uri = process.env.MONGODB_TEST_URI;

    if (!uri) {
        throw new Error("MONGODB_TEST_URI is not configured");
    }

    const parsedUri = new URL(uri);
    if (
        !["localhost", "127.0.0.1"].includes(parsedUri.hostname) ||
        parsedUri.pathname.replace("/", "") !== "task_management_test"
    ) {
        throw new Error("Refusing to run tests against an unexpected database");
    }

    await mongoose.connect(uri);
    await mongoose.connection.dropDatabase();

    for (const [who, user] of Object.entries(users)) {
        const response = await request(app).post("/api/auth/register").send(user);
        if (response.statusCode !== 200) {
            throw new Error(`Registering ${who} failed: ${JSON.stringify(response.body)}`);
        }
        tokens[who] = response.body.token;
    }

    const created = await request(app).post("/api/task/add").set(as("owner")).send(validTask());
    if (created.statusCode !== 200) {
        throw new Error(`Creating the task failed: ${JSON.stringify(created.body)}`);
    }
    taskId = created.body.data._id;
});

after(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
});

// --- Ownership ---

test("Another user cannot edit someone else's task", async () => {
    const response = await request(app)
        .put(`/api/task/${taskId}`)
        .set(as("other"))
        .send(validTask({ title: "Hacked" }));

    assert.equal(response.statusCode, 403);
});

test("Another user cannot delete someone else's task", async () => {
    const response = await request(app).delete(`/api/task/${taskId}`).set(as("other"));

    assert.equal(response.statusCode, 403);
});

test("Another user cannot move someone else's task", async () => {
    const response = await request(app)
        .put(`/api/task/category/${taskId}`)
        .set(as("other"))
        .send({ category: "done" });

    assert.equal(response.statusCode, 403);
});

test("The task is unchanged after the blocked attempts", async () => {
    const response = await request(app).get(`/api/task/${taskId}`);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.title, validTask().title);
    assert.equal(response.body.data.category, "to-do");
});

test("The assignee can move the task but cannot edit it", async () => {
    const move = await request(app)
        .put(`/api/task/category/${taskId}`)
        .set(as("assignee"))
        .send({ category: "in-progress" });
    assert.equal(move.statusCode, 200);
    assert.equal(move.body.data.category, "in-progress");

    const edit = await request(app)
        .put(`/api/task/${taskId}`)
        .set(as("assignee"))
        .send(validTask({ title: "Changed by assignee" }));
    assert.equal(edit.statusCode, 403);
});

test("The owner can edit the task", async () => {
    const response = await request(app)
        .put(`/api/task/${taskId}`)
        .set(as("owner"))
        .send(validTask({ title: "Edited by owner" }));

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.data.title, "Edited by owner");
});

// --- Sanitization (NoSQL injection) ---

test("Login rejects a MongoDB operator instead of an email", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({ email: { $ne: null }, password: "anything" });

    assert.equal(response.statusCode, 400);
});

test("Register rejects a MongoDB operator in any field", async () => {
    const response = await request(app)
        .post("/api/auth/register")
        .send({ name: "X", email: `x-${stamp}@example.com`, password: { $gt: "" } });

    assert.equal(response.statusCode, 400);
});

test("Query strings with MongoDB operators are rejected", async () => {
    const response = await request(app)
        .get("/api/task/all?days[$gt]=1")
        .set(as("owner"));

    assert.equal(response.statusCode, 400);
});

// --- Validation ---

test("Task creation rejects an unknown priority", async () => {
    const response = await request(app)
        .post("/api/task/add")
        .set(as("owner"))
        .send(validTask({ title: "Bad priority", priority: "Urgent!!!" }));

    assert.equal(response.statusCode, 400);
});

test("Task creation rejects an empty or very long title", async () => {
    for (const title of ["   ", "x".repeat(201)]) {
        const response = await request(app)
            .post("/api/task/add")
            .set(as("owner"))
            .send(validTask({ title }));

        assert.equal(response.statusCode, 400);
    }
});

test("Task creation rejects a checklist that is not a list", async () => {
    const response = await request(app)
        .post("/api/task/add")
        .set(as("owner"))
        .send(validTask({ title: "Bad checklist", checklist: "not a list" }));

    assert.equal(response.statusCode, 400);
});

test("Moving a task rejects an unknown category", async () => {
    const response = await request(app)
        .put(`/api/task/category/${taskId}`)
        .set(as("owner"))
        .send({ category: "deleted" });

    assert.equal(response.statusCode, 400);
});

test("Registration rejects an invalid email", async () => {
    const response = await request(app)
        .post("/api/auth/register")
        .send({ name: "Bad", email: "not-an-email", password: "GoodPass@123" });

    assert.equal(response.statusCode, 400);
});

// --- Not found instead of server errors ---

test("Invalid or unknown task IDs return 404, not 500", async () => {
    const unknownId = new mongoose.Types.ObjectId().toString();

    for (const id of ["123", unknownId]) {
        const read = await request(app).get(`/api/task/${id}`);
        assert.equal(read.statusCode, 404);

        const remove = await request(app).delete(`/api/task/${id}`).set(as("owner"));
        assert.equal(remove.statusCode, 404);
    }
});

test("The list of all users is no longer exposed", async () => {
    const response = await request(app).get("/api/user/users").set(as("other"));

    assert.equal(response.statusCode, 404);
});

test("The owner can delete the task", async () => {
    const response = await request(app).delete(`/api/task/${taskId}`).set(as("owner"));

    assert.equal(response.statusCode, 200);
});
