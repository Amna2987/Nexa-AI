require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const cookieParser = require("cookie-parser");
const session = require("express-session");

const MongoStore = require("connect-mongo").default;

const authRoutes = require("./routes/auth.routes");
const errorMiddleware = require("./middlewares/error.middleware");
const csrfProtection = require("./middlewares/csrf.middleware");
const passport = require("./config/passport");
const adminRoutes = require("./routes/admin.routes");
const userRoutes = require("./routes/user.routes");

const { AppError } = require("./utils/errors");

const app = express();


const env = require("./config/validate-env");
const connectDB = require("./config/db");

const isProduction = process.env.NODE_ENV === "production";

// Trust only the number of reverse proxies actually in front of Express.
// Set TRUST_PROXY=1 when deployed behind exactly one trusted proxy.

const trustProxy = Number(process.env.TRUST_PROXY || 0);

if (!Number.isInteger(trustProxy) || trustProxy < 0) {
  throw new Error("Invalid TRUST_PROXY configuration.");
}

if (trustProxy > 0) {
  app.set("trust proxy", trustProxy);
}

// Disable technology disclosure.
app.disable("x-powered-by");

// Security response headers.
app.use(helmet());

// Limit incoming request body sizes.
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

// Parse cookies.
app.use(cookieParser());

// Exact frontend origins. Multiple origins can be comma-separated.
const allowedOrigins = env.ALLOWED_ORIGINS
  .split(",")
  .map((origin) => origin.trim());

const allowedOriginSet = new Set(allowedOrigins);

// CORS.
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOriginSet.has(origin)) {
        return callback(null, true);
      }

      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    optionsSuccessStatus: 204,
  }),
);

// CSRF protection for state-changing API requests.
app.use("/api", csrfProtection);

// Ensure MongoDB is connected before handling database-dependent requests.
app.use(async (req, res, next) => {
  try {
    await connectDB(env.MONGO_URI);
    next();
  } catch (error) {
    next(error);
  }
});

// Temporary Passport OAuth state sessions.
app.use(
  session({
    name: "nexa.oauth.sid",
    secret: process.env.OAUTH_SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    store: MongoStore.create({
      mongoUrl: process.env.MONGO_URI,
      collectionName: "oauth_sessions",
      ttl: 15 * 60,
    }),

    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: "lax",
      path: "/api/auth",
      maxAge: 15 * 60 * 1000,
    },
  }),
);

// Passport handles OAuth authentication.
app.use(passport.initialize());

// Health check.
app.get("/api/health", (req, res) => {
  return res.status(200).json({
    success: true,
    message: "Nexa AI API is running",
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Admin routes
app.use("/api/admin", adminRoutes);

// User routes
app.use("/api/user", userRoutes);

// API not found
app.use("/api", (req, res, next) => {
  next(new AppError("API endpoint not found", 404, "ROUTE_NOT_FOUND"));
});

// Error handling must remain last.
app.use(errorMiddleware);

module.exports = app;
