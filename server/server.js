
require("dotenv").config();

const mongoose = require("mongoose");

const env = require("./config/validate-env");
const connectDB = require("./config/db");
const app = require("./app");

let server;
let shuttingDown = false;

async function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return;

  shuttingDown = true;

  console.log(`Shutting down Nexa AI: ${reason}`);

  try {
    if (server) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) reject(error);
          else resolve();
        });
      });
    }

    await mongoose.disconnect();

    process.exitCode = exitCode;
  } catch (error) {
    console.error("Shutdown error:", error.name);
    process.exitCode = 1;
  }
}

process.on("SIGINT", () => {
  void shutdown("SIGINT");
});

process.on("SIGTERM", () => {
  void shutdown("SIGTERM");
});

process.on("unhandledRejection", (error) => {
  console.error("Unhandled promise rejection:", error.name);
  void shutdown("Unhandled promise rejection", 1);
});

process.on("uncaughtException", (error) => {
  console.error("Uncaught exception:", error.name);
  if (process.env.NODE_ENV !== "production") {
    console.error(error.stack);
  }

  void shutdown("Uncaught exception", 1);
});

async function startServer() {
  try {
    await connectDB(env.MONGO_URI);

    server = app.listen(env.PORT, () => {
      console.log(
        `Nexa AI server running on port ${env.PORT}`
      );
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);

    if (process.env.NODE_ENV !== "production") {
      if (error.cause) {
        console.error(error.cause.message);
      }
    }

    process.exitCode = 1;
  }
}

startServer();
