
const { z } = require("zod");

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  PORT: z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .default(5000),

  TRUST_PROXY: z.coerce
    .number()
    .int()
    .min(0)
    .max(10)
    .default(0),

  MONGO_URI: z.string().min(1),

  // One frontend URL for email links and OAuth redirects
  CLIENT_ORIGIN: z.string().url(),

  // Comma-separated list of permitted frontend origins
  ALLOWED_ORIGINS: z.string().min(1),

  ACCESS_TOKEN_SECRET: z.string().min(32),
  REFRESH_TOKEN_SECRET: z.string().min(32),

  ACCESS_TOKEN_EXP: z.string().default("15m"),
  REFRESH_TOKEN_EXP: z.string().default("7d"),

  EMAIL_USER: z.string().email(),
  EMAIL_PASS: z.string().min(1),

  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_CALLBACK_URL: z.string().url(),

  OAUTH_SESSION_SECRET: z.string().min(32),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid server environment configuration:");

  for (const issue of result.error.issues) {
    console.error(`- ${issue.path.join(".")}: ${issue.message}`);
  }

  process.exit(1);
}

const env = result.data;

// Validate each comma-separated allowed origin
const allowedOrigins = env.ALLOWED_ORIGINS
  .split(",")
  .map((origin) => origin.trim());

for (const origin of allowedOrigins) {
  try {
    const parsedOrigin = new URL(origin);

    if (
      !["http:", "https:"].includes(parsedOrigin.protocol) ||
      parsedOrigin.origin !== origin
    ) {
      throw new Error();
    }
  } catch {
    console.error(
      `Invalid ALLOWED_ORIGINS entry: "${origin}". Use only absolute origins, e.g. https://example.com`
    );

    process.exit(1);
  }
}

if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) {
  console.error(
    "ACCESS_TOKEN_SECRET and REFRESH_TOKEN_SECRET must be different."
  );

  process.exit(1);
}

if (
  env.ACCESS_TOKEN_SECRET === env.OAUTH_SESSION_SECRET ||
  env.REFRESH_TOKEN_SECRET === env.OAUTH_SESSION_SECRET
) {
  console.error(
    "JWT secrets and OAUTH_SESSION_SECRET must be different."
  );

  process.exit(1);
}

module.exports = env;
