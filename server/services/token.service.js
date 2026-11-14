const jwt = require("jsonwebtoken");

const ACCESS_SECRET = process.env.ACCESS_TOKEN_SECRET;
const REFRESH_SECRET = process.env.REFRESH_TOKEN_SECRET;

const ACCESS_EXP = process.env.ACCESS_TOKEN_EXP || "15m";
const REFRESH_EXP = process.env.REFRESH_TOKEN_EXP || "7d";

exports.signAccessToken = (payload) =>
  jwt.sign(payload, ACCESS_SECRET, {
    expiresIn: ACCESS_EXP,
    algorithm: "HS256",
  });

exports.signRefreshToken = (payload) =>
  jwt.sign(payload, REFRESH_SECRET, {
    expiresIn: REFRESH_EXP,
    algorithm: "HS256",
  });

exports.verifyAccessToken = (token) =>
  jwt.verify(token, ACCESS_SECRET, {
    algorithms: ["HS256"],
  });

exports.verifyRefreshToken = (token) =>
  jwt.verify(token, REFRESH_SECRET, {
    algorithms: ["HS256"],
  });