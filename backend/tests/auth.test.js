
require("dotenv").config();

const { before, after, test } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");

const app = require("../app");
const User = require("../models/user");

const testEmail = `devops-test-${Date.now()}@example.com`;
const testPassword = "TestPassword@123";

let authToken;
let userId;

before(async () => {
    const uri = process.env.MONGODB_TEST_URI;

    if (!uri) {
        throw new Error("MONGODB_TEST_URI is not configured");
    }

    const parsedUri = new URL(uri);
    const databaseName = parsedUri.pathname.replace("/", "");

    // Safety check: never run tests against a development database.
    if (
        !["localhost", "127.0.0.1"].includes(parsedUri.hostname) ||
        databaseName !== "task_management_test"
    ) {
        throw new Error("Refusing to run tests against an unexpected database");
    }

    await mongoose.connect(uri);

    // This deletes data only from the dedicated test database.
    await mongoose.connection.dropDatabase();

    console.log("Connected to isolated test database");
});

after(async () => {
    if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
    }
});

test("User registration should create a new account", async () => {
    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "DevOps Test User",
            email: testEmail,
            password: testPassword,
        });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.message, "Registration Successfully");

    assert.ok(response.body.token);

    authToken = response.body.token;

    const decodedToken = jwt.verify(
        authToken,
        process.env.JWT_SECRET
    );

    userId = decodedToken.userId;

    const user = await User.findById(userId);

    assert.ok(user);
    assert.notEqual(user.password, testPassword);
});

test("Duplicate registration should be rejected", async () => {
    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "DevOps Test User",
            email: testEmail,
            password: testPassword,
        });

    assert.equal(response.statusCode, 400);
    assert.equal(response.body.message, "User Already Exist");
});

test("Login should succeed with correct credentials", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: testEmail,
            password: testPassword,
        });

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.message, "Login Successfully");
    assert.ok(response.body.token);
    assert.ok(response.body.data._id);
});

test("Login should fail with an incorrect password", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: testEmail,
            password: "WrongPassword123",
        });

    assert.equal(response.statusCode, 401);
    assert.equal(response.body.message, "Incorrect Password");
});

test("Protected API should reject a missing token", async () => {
    const response = await request(app)
        .get("/api/task/all");

    assert.equal(response.statusCode, 401);
});

test("Protected API should reject an invalid token", async () => {
    const response = await request(app)
        .get("/api/task/all")
        .set("Authorization", "Bearer invalid-token");

    assert.equal(response.statusCode, 401);
});

test("Protected API should accept a valid token", async () => {
    assert.ok(authToken, "Registration test must generate a token");

    const response = await request(app)
        .get("/api/task/all")
        .set("Authorization", `Bearer ${authToken}`);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.message, "success");

    assert.ok(Array.isArray(response.body.data.backlog));
    assert.ok(Array.isArray(response.body.data.todo));
    assert.ok(Array.isArray(response.body.data.inProgress));
    assert.ok(Array.isArray(response.body.data.done));
});
