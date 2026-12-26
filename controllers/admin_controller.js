const mongoose = require("mongoose");
const User = require("../models/user");
const Review = require("../models/review");

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

// Add employee to the logged-in admin's reviewArray (prevents duplicates and self-review)
module.exports.addToReview = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    if (String(targetId) === String(req.user._id)) {
      req.flash("error", "You cannot add yourself to your review queue.");
      return res.redirect("/user");
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      req.flash("error", "Employee not found.");
      return res.redirect("/user");
    }

    const alreadyQueued = (req.user.reviewArray || []).some(
      (id) => String(id) === String(targetId)
    );
    if (alreadyQueued) {
      req.flash("error", `${targetUser.name} is already in your review queue.`);
      return res.redirect("/user");
    }

    await User.findByIdAndUpdate(req.user._id, {
      $addToSet: { reviewArray: targetUser._id },
    });

    req.flash("success", `${targetUser.name} added to your review queue.`);
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in adding employee to review list:", err);
    req.flash("error", "Could not add employee to review list.");
    return res.redirect("/user");
  }
};

// Remove employee from the logged-in user's pending review list
module.exports.removeFromReviewList = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    await User.findByIdAndUpdate(req.user._id, {
      $pull: { reviewArray: targetId },
    });

    req.flash("success", "Removed employee from your review queue.");
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in removing employee from review list:", err);
    req.flash("error", "Could not remove employee from review list.");
    return res.redirect("/user");
  }
};

// Promote an employee to admin
module.exports.addAdmin = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    const updated = await User.findByIdAndUpdate(
      targetId,
      { isAdmin: true },
      { new: true }
    );
    if (!updated) {
      req.flash("error", "Employee not found.");
      return res.redirect("/user");
    }

    req.flash("success", `${updated.name} is now an admin.`);
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in promoting employee to admin:", err);
    req.flash("error", "Could not promote employee to admin.");
    return res.redirect("/user");
  }
};

// Revoke an employee's admin access (prevents self-demotion)
module.exports.deleteAdmin = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    if (String(targetId) === String(req.user._id)) {
      req.flash("error", "You cannot remove your own admin privileges.");
      return res.redirect("/user");
    }

    const updated = await User.findByIdAndUpdate(
      targetId,
      { isAdmin: false },
      { new: true }
    );
    if (!updated) {
      req.flash("error", "Employee not found.");
      return res.redirect("/user");
    }

    req.flash("success", `Removed admin access from ${updated.name}.`);
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in demoting admin to employee:", err);
    req.flash("error", "Could not remove admin access.");
    return res.redirect("/user");
  }
};

// Delete an employee and clean up related review records and references
module.exports.deleteUser = async function (req, res) {
  try {
    const targetId = req.params.id;
    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    if (String(targetId) === String(req.user._id)) {
      req.flash("error", "You cannot delete your own account.");
      return res.redirect("/user");
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      req.flash("error", "Employee not found.");
      return res.redirect("/user");
    }

    // Find all reviews written by or about this user
    const relatedReviews = await Review.find({
      $or: [{ reviewedEmployee: targetId }, { reviewedBy: targetId }],
    }).select("_id");
    const relatedReviewIds = relatedReviews.map((r) => r._id);

    // Clean up references across all users
    if (relatedReviewIds.length > 0) {
      await User.updateMany(
        { reviews: { $in: relatedReviewIds } },
        { $pull: { reviews: { $in: relatedReviewIds } } }
      );
      await Review.deleteMany({ _id: { $in: relatedReviewIds } });
    }

    await User.updateMany(
      { reviewArray: targetId },
      { $pull: { reviewArray: targetId } }
    );

    await User.findByIdAndDelete(targetId);

    req.flash("success", `Deleted employee ${targetUser.name}.`);
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in deleting employee:", err);
    req.flash("error", "Could not delete employee.");
    return res.redirect("/user");
  }
};
