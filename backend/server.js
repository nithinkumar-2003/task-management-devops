
require("dotenv").config();

const mongoose = require("mongoose");
const app = require("./app");

const PORT = process.env.PORT || 3000;

async function startServer() {
    try {
        if (!process.env.MONGODB_URI) {
            throw new Error("MONGODB_URI is missing from environment variables");
        }

        await mongoose.connect(process.env.MONGODB_URI);

        console.log("Database Connection established");

        const server = app.listen(PORT, () => {
            console.log(`Server listening on port ${PORT}`);
        });

        return server;
    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exitCode = 1;
    }
}

// Start the server only when this file is executed directly.
if (require.main === module) {
    startServer();
}

module.exports = startServer;
