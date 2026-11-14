
const mongoose = require("mongoose");

async function connectDB(mongoUri) {
  if (!mongoUri) {
    throw new Error("MONGO_URI is missing.");
  }

  try {
    await mongoose.connect(mongoUri, {
      maxPoolSize: 10,
      minPoolSize: 0,
    });

    console.log("MongoDB connected successfully.");

    mongoose.connection.on("error", (error) => {
      console.error(
        "MongoDB connection error:",
        error.name
      );
    });

    mongoose.connection.on("disconnected", () => {
      console.warn("MongoDB disconnected.");
    });

    mongoose.connection.on("reconnected", () => {
      console.log("MongoDB reconnected.");
    });

    return mongoose.connection;
  } catch (error) {
    const connectionError = new Error(
      "Unable to connect to MongoDB."
    );

    connectionError.cause = error;

    throw connectionError;
  }
}

module.exports = connectDB;
