require("dotenv").config();

const express = require("express");
const cookieParser = require("cookie-parser");
const expressLayouts = require("express-ejs-layouts");
const session = require("express-session");
const passport = require("passport");
const MongoStore = require("connect-mongo");
const mongoose = require("mongoose");
const flash = require("connect-flash");

const db = require("./config/mongoose");
require("./config/passport-local-strategy");
const customMware = require("./config/middleware");

const app = express();
const port = process.env.PORT || process.env.port || 10000;
const isProduction = process.env.NODE_ENV === "production";
const mongoUrl =
  process.env.MONGODB_URL || "mongodb://localhost/employee-review-system";
const sessionSecret = process.env.SESSION_SECRET;

if (!sessionSecret) {
  console.warn(
    "Warning: SESSION_SECRET is not set. Using an insecure development fallback; set SESSION_SECRET in .env."
  );
}

if (isProduction) {
  app.set("trust proxy", 1);
}

app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static("./assets"));
app.use(expressLayouts);

app.set("layout extractStyles", true);
app.set("layout extractScripts", true);

// set up the view engine
app.set("view engine", "ejs");
app.set("views", "./views");

// mongo store persists session cookies in MongoDB
app.use(
  session({
    name: "employee-review",
    secret: sessionSecret || "dev-only-insecure-secret",
    saveUninitialized: false,
    resave: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24, // 24 hours
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
    },
    store: MongoStore.create({
      mongoUrl,
    }),
  })
);

app.use(passport.initialize());
app.use(passport.session());

app.use(flash());
app.use(customMware.setFlash);
app.use(passport.setAuthenticatedUser);

// use express router
app.use("/", require("./routes"));

// 404 handler
app.use((req, res) => {
  return res.status(404).render("error", {
    title: "Page Not Found",
    statusCode: 404,
    message: "The page you are looking for does not exist.",
  });
});

// global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);
  if (res.headersSent) {
    return next(err);
  }
  return res.status(500).render("error", {
    title: "Something Went Wrong",
    statusCode: 500,
    message: isProduction
      ? "An unexpected error occurred. Please try again later."
      : err.message || "An unexpected error occurred.",
  });
});

mongoose.connection.once("open", () => {
  console.log("Connected to MongoDB");
});

app.listen(port, function (err) {
  if (err) {
    console.log(`Error: ${err}`);
    return;
  }

  console.log(`Server is running on port: ${port}`);
});
