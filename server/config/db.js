
const mongoose = require("mongoose");

let connectionPromise = null;

async function connectDB(mongoUri) {
  if (!mongoUri) {
    throw new Error("MONGO_URI is missing.");
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(mongoUri, {
        maxPoolSize: 5,
        minPoolSize: 0,
        serverSelectionTimeoutMS: 10000,
      })
      .then(() => {
        console.log("MongoDB connected successfully.");
        return mongoose.connection;
      })
      .catch((error) => {
        connectionPromise = null;

        const connectionError = new Error(
          "Unable to connect to MongoDB."
        );

        connectionError.cause = error;
        throw connectionError;
      });
  }

  return connectionPromise;
}

module.exports = connectDB;
