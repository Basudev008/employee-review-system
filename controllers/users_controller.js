const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const Review = require("../models/review");
const User = require("../models/user");

const SALT_ROUNDS = 10;

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Render user / admin dashboard
module.exports.profile = async function (req, res) {
  try {
    const searchQuery = (req.query.q || "").trim();
    const roleFilter = ["all", "admin", "employee"].includes(req.query.role)
      ? req.query.role
      : "all";

    const [currentUser, reviews, receivedReviews, allUsers] = await Promise.all([
      User.findById(req.user._id).populate("reviewArray"),
      Review.find({ reviewedBy: req.user._id })
        .sort({ createdAt: -1 })
        .populate("reviewedEmployee")
        .populate("reviewedBy"),
      Review.find({ reviewedEmployee: req.user._id })
        .sort({ createdAt: -1 })
        .populate("reviewedBy"),
      req.user.isAdmin
        ? User.find({ _id: { $ne: req.user._id } })
            .select("name email isAdmin reviews")
            .sort({ name: 1 })
            .populate({
              path: "reviews",
              options: { sort: { createdAt: -1 } },
              populate: [
                { path: "reviewedEmployee", select: "name email" },
                { path: "reviewedBy", select: "name email" },
              ],
            })
        : Promise.resolve([]),
    ]);

    let users = allUsers;
    if (req.user.isAdmin) {
      if (roleFilter === "admin") {
        users = users.filter((u) => u.isAdmin);
      } else if (roleFilter === "employee") {
        users = users.filter((u) => !u.isAdmin);
      }
      if (searchQuery) {
        const re = new RegExp(escapeRegex(searchQuery), "i");
        users = users.filter((u) => re.test(u.name) || re.test(u.email));
      }
    }

    return res.render("user_profile", {
      title: "Dashboard",
      users,
      allEmployees: allUsers,
      currentUser,
      reviews,
      receivedReviews,
      searchQuery,
      roleFilter,
    });
  } catch (err) {
    console.error("Error in loading dashboard:", err);
    req.flash("error", "Could not load dashboard.");
    return res.redirect("/");
  }
};

module.exports.signUp = function (req, res) {
  if (req.isAuthenticated()) {
    return res.redirect("/user");
  }
  return res.render("user_sign_up", {
    title: "Sign Up",
  });
};

module.exports.signIn = function (req, res) {
  if (req.isAuthenticated()) {
    return res.redirect("/user");
  }
  return res.render("user_sign_in", {
    title: "Sign In",
  });
};

// Register a new user with explicit fields and bcrypt-hashed password
module.exports.create = async function (req, res) {
  try {
    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const password = req.body.password || "";
    const confirmPassword = req.body.confirm_password || "";

    if (!name || !email || !password) {
      req.flash("error", "All fields are required.");
      return res.redirect("/user/sign-up");
    }

    if (password.length < 6) {
      req.flash("error", "Password must be at least 6 characters long.");
      return res.redirect("/user/sign-up");
    }

    if (password !== confirmPassword) {
      req.flash("error", "Passwords do not match.");
      return res.redirect("/user/sign-up");
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      req.flash("error", "An account with this email already exists.");
      return res.redirect("/user/sign-in");
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    await User.create({
      name,
      email,
      password: hashedPassword,
      isAdmin: false,
      reviewArray: [],
      reviews: [],
    });

    req.flash("success", "Account created successfully! Please sign in.");
    return res.redirect("/user/sign-in");
  } catch (err) {
    console.error("Error in creating user:", err);
    req.flash("error", "Could not create account. Please try again.");
    return res.redirect("/user/sign-up");
  }
};

module.exports.createSession = function (req, res) {
  req.flash("success", "Logged in successfully!");
  return res.redirect("/user");
};

module.exports.destroySession = function (req, res, next) {
  req.logout(function (err) {
    if (err) {
      console.error("Error in signing out:", err);
      return next(err);
    }
    req.flash("success", "You have logged out!");
    return res.redirect("/");
  });
};

// Render form to update own profile, or any employee if admin
module.exports.updatePage = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid user ID.");
      return res.redirect("/user");
    }

    const isSelf = String(targetId) === String(req.user._id);
    if (!isSelf && !req.user.isAdmin) {
      req.flash("error", "You are not authorized to edit this profile.");
      return res.redirect("/user");
    }

    const updateUser = await User.findById(targetId);
    if (!updateUser) {
      req.flash("error", "User not found.");
      return res.redirect("/user");
    }

    return res.render("update_employee", {
      title: "Update Account",
      updateUser,
    });
  } catch (err) {
    console.error("Error in loading update page:", err);
    req.flash("error", "Could not load account settings.");
    return res.redirect("/user");
  }
};

// Update user details with optional password change and strict field allowlist
module.exports.updateUser = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid user ID.");
      return res.redirect("/user");
    }

    const isSelf = String(targetId) === String(req.user._id);
    if (!isSelf && !req.user.isAdmin) {
      req.flash("error", "You are not authorized to edit this profile.");
      return res.redirect("/user");
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      req.flash("error", "User not found.");
      return res.redirect("/user");
    }

    const name = (req.body.name || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const newPassword = req.body.password || "";
    const confirmPassword = req.body.confirm_password || "";
    const oldPassword = req.body.oldPassword || "";

    if (!name || !email) {
      req.flash("error", "Name and email are required.");
      return res.redirect(`/user/update/${targetId}`);
    }

    // Ensure email isn't already taken by a different user
    const duplicate = await User.findOne({ email, _id: { $ne: targetId } });
    if (duplicate) {
      req.flash("error", "Another account is already using that email.");
      return res.redirect(`/user/update/${targetId}`);
    }

    const updates = { name, email };

    // Only validate & change password if the user supplied a new password
    if (newPassword || confirmPassword) {
      if (newPassword.length < 6) {
        req.flash("error", "New password must be at least 6 characters long.");
        return res.redirect(`/user/update/${targetId}`);
      }
      if (newPassword !== confirmPassword) {
        req.flash("error", "New passwords do not match.");
        return res.redirect(`/user/update/${targetId}`);
      }

      // Non-admins must verify their current password when changing password
      if (!req.user.isAdmin) {
        if (!oldPassword) {
          req.flash("error", "Please enter your current password.");
          return res.redirect(`/user/update/${targetId}`);
        }
        const matches = await bcrypt.compare(oldPassword, targetUser.password);
        if (!matches) {
          req.flash("error", "Current password is incorrect.");
          return res.redirect(`/user/update/${targetId}`);
        }
      }

      updates.password = await bcrypt.hash(newPassword, SALT_ROUNDS);
    }

    await User.findByIdAndUpdate(targetId, { $set: updates });

    req.flash("success", "Account details updated successfully.");
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in updating user:", err);
    req.flash("error", "Could not update account details.");
    return res.redirect("/user");
  }
};
