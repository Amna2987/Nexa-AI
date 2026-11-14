const passport = require("passport");
const GoogleStrategy = require("passport-google-oauth20").Strategy;
const authServices = require("../services/auth.services");

passport.use(
  new GoogleStrategy(
    {
      clientID: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      callbackURL: process.env.GOOGLE_CALLBACK_URL,
scope: ["openid", "profile", "email"],
      state: true,
    },
    
   async (accessToken, refreshToken, profile, done) => {
  try {
    console.log("[Google OAuth] Profile diagnostics:", {
      hasGoogleId: Boolean(profile.id),
      hasEmail: Boolean(profile.emails?.[0]?.value),
      emailVerifiedClaim: profile._json?.email_verified,
      emailVerifiedClaimType: typeof profile._json?.email_verified,
      normalizedEmailVerified: profile.emails?.[0]?.verified,
    });

    const authResult =
      await authServices.googleLoginService(profile);

    return done(null, authResult);
  } catch (error) {
    return done(error);
  }
}
  ),
);

module.exports = passport;
