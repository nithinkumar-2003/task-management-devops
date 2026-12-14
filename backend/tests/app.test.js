
const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../app");

// Test 1: Check the application root endpoint
test("GET / should return the welcome message", async () => {
    const response = await request(app).get("/");

    assert.equal(response.statusCode, 200);
    assert.equal(
        response.body.message,
        "Welcome to Task_Management!"
    );
});

// Test 2: Check an invalid route
test("GET /invalid-route should return 404", async () => {
    const response = await request(app).get("/invalid-route");

    assert.equal(response.statusCode, 404);
    assert.equal(response.body.error, "Invalid Route");
});

// Test 3: Check JSON response
test("GET / should return JSON content", async () => {
    const response = await request(app).get("/");

    assert.match(
        response.headers["content-type"],
        /application\/json/
    );
});
