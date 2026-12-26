const passport = require("passport");
const bcrypt = require("bcryptjs");
const LocalStrategy = require("passport-local").Strategy;
const User = require("../models/user");

passport.use(
  new LocalStrategy(
    {
      usernameField: "email",
      passReqToCallback: true,
    },
    async function (req, email, password, done) {
      try {
        const normalizedEmail = (email || "").trim().toLowerCase();
        const user = await User.findOne({ email: normalizedEmail });

        if (!user) {
          req.flash("error", "Invalid email or password.");
          return done(null, false);
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
          req.flash("error", "Invalid email or password.");
          return done(null, false);
        }

        return done(null, user);
      } catch (err) {
        console.error("Error in passport authentication:", err);
        return done(err);
      }
    }
  )
);

passport.serializeUser(function (user, done) {
  done(null, user.id);
});

passport.deserializeUser(async function (id, done) {
  try {
    const user = await User.findById(id);
    return done(null, user || false);
  } catch (err) {
    console.error("Error in deserializing user:", err);
    return done(err);
  }
});

// require an authenticated session
passport.checkAuthentication = function (req, res, next) {
  if (req.isAuthenticated()) {
    return next();
  }
  req.flash("error", "Please sign in to continue.");
  return res.redirect("/user/sign-in");
};

// require an authenticated admin session
passport.checkAdmin = function (req, res, next) {
  if (!req.isAuthenticated()) {
    req.flash("error", "Please sign in to continue.");
    return res.redirect("/user/sign-in");
  }
  if (!req.user.isAdmin) {
    req.flash("error", "Admin access is required for that action.");
    return res.redirect("/user");
  }
  return next();
};

passport.setAuthenticatedUser = function (req, res, next) {
  if (req.isAuthenticated()) {
    res.locals.user = req.user;
  }
  next();
};

module.exports = passport;
