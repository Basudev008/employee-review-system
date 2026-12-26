const mongoose = require("mongoose");
const Review = require("../models/review");
const User = require("../models/user");

function isValidId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function parseRating(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") {
    return undefined;
  }
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 1 || num > 5) {
    return null;
  }
  return num;
}

// Render the review form for a target employee
module.exports.reviewHome = async function (req, res) {
  try {
    if (!isValidId(req.params.id)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    if (String(req.params.id) === String(req.user._id)) {
      req.flash("error", "You cannot review yourself.");
      return res.redirect("/user");
    }

    const reviewUser = await User.findById(req.params.id);
    if (!reviewUser) {
      req.flash("error", "Employee not found.");
      return res.redirect("/user");
    }

    return res.render("add_review", {
      title: "Write Review",
      reviewUser,
    });
  } catch (err) {
    console.error("Error in loading review page:", err);
    req.flash("error", "Could not load review page.");
    return res.redirect("/user");
  }
};

// Create a new review and remove the employee from the reviewer's pending queue
module.exports.addReview = async function (req, res) {
  try {
    const targetId = req.body.reviewedEmployee;
    const feedback = (req.body.feedback || "").trim();
    const cycle = (req.body.cycle || "").trim().slice(0, 60);
    const rating = parseRating(req.body.rating);

    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee selected.");
      return res.redirect("/user");
    }

    if (String(targetId) === String(req.user._id)) {
      req.flash("error", "You cannot review yourself.");
      return res.redirect("/user");
    }

    if (!feedback) {
      req.flash("error", "Feedback cannot be empty.");
      return res.redirect("back");
    }

    if (rating === null) {
      req.flash("error", "Rating must be a whole number between 1 and 5.");
      return res.redirect("back");
    }

    const targetUser = await User.findById(targetId);
    if (!targetUser) {
      req.flash("error", "Employee not found.");
      return res.redirect("/user");
    }

    // Prevent duplicate review by the same reviewer for the same employee and cycle
    const existing = await Review.findOne({
      reviewedEmployee: targetUser._id,
      reviewedBy: req.user._id,
      cycle,
    });
    if (existing) {
      req.flash(
        "error",
        cycle
          ? `You already submitted a review for ${targetUser.name} in "${cycle}". You can edit it below.`
          : `You already submitted a review for ${targetUser.name}. You can edit it below or specify a review cycle.`
      );
      return res.redirect("/user");
    }

    const reviewData = {
      reviewedEmployee: targetUser._id,
      reviewedBy: req.user._id,
      feedback,
      cycle,
    };
    if (rating !== undefined) {
      reviewData.rating = rating;
    }

    const review = await Review.create(reviewData);

    await User.findByIdAndUpdate(targetUser._id, {
      $push: { reviews: review._id },
    });
    await User.findByIdAndUpdate(req.user._id, {
      $pull: { reviewArray: targetUser._id },
    });

    req.flash("success", "Review added successfully.");
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in adding review:", err);
    req.flash("error", "Could not submit review.");
    return res.redirect("/user");
  }
};

// Assign another employee to review a target employee (admin only)
module.exports.addReviewer = async function (req, res) {
  try {
    const email = (req.body.reviewerEmail || "").trim().toLowerCase();
    const targetId = req.body.reviewedEmployee;

    if (!isValidId(targetId)) {
      req.flash("error", "Invalid employee ID.");
      return res.redirect("/user");
    }

    if (!email) {
      req.flash("error", "Please enter a reviewer email.");
      return res.redirect("/user");
    }

    const [reviewer, targetUser] = await Promise.all([
      User.findOne({ email }),
      User.findById(targetId),
    ]);

    if (!targetUser) {
      req.flash("error", "Target employee not found.");
      return res.redirect("/user");
    }

    if (!reviewer) {
      req.flash("error", `No user found with email ${email}.`);
      return res.redirect("/user");
    }

    if (String(reviewer._id) === String(targetUser._id)) {
      req.flash("error", "An employee cannot be assigned to review themselves.");
      return res.redirect("/user");
    }

    const alreadyAssigned = (reviewer.reviewArray || []).some(
      (id) => String(id) === String(targetUser._id)
    );
    if (alreadyAssigned) {
      req.flash(
        "error",
        `${reviewer.name} is already assigned to review ${targetUser.name}.`
      );
      return res.redirect("/user");
    }

    await User.findByIdAndUpdate(reviewer._id, {
      $addToSet: { reviewArray: targetUser._id },
    });

    req.flash(
      "success",
      `Assigned ${reviewer.name} to review ${targetUser.name}.`
    );
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in adding reviewer:", err);
    req.flash("error", "Could not assign reviewer.");
    return res.redirect("/user");
  }
};

// Render form to edit an existing review (author or admin only)
module.exports.updateView = async function (req, res) {
  try {
    if (!isValidId(req.params.id)) {
      req.flash("error", "Invalid review ID.");
      return res.redirect("/user");
    }

    const review = await Review.findById(req.params.id)
      .populate("reviewedEmployee")
      .populate("reviewedBy");

    if (!review) {
      req.flash("error", "Review not found.");
      return res.redirect("/user");
    }

    const isOwner =
      review.reviewedBy && String(review.reviewedBy._id) === String(req.user._id);
    if (!isOwner && !req.user.isAdmin) {
      req.flash("error", "You are not authorized to edit this review.");
      return res.redirect("/user");
    }

    return res.render("update_review", {
      title: "Update Review",
      review,
    });
  } catch (err) {
    console.error("Error in loading update review page:", err);
    req.flash("error", "Could not load review for editing.");
    return res.redirect("/user");
  }
};

// Save changes to an existing review (author or admin only)
module.exports.updateReview = async function (req, res) {
  try {
    if (!isValidId(req.params.id)) {
      req.flash("error", "Invalid review ID.");
      return res.redirect("/user");
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      req.flash("error", "Review not found.");
      return res.redirect("/user");
    }

    const isOwner = String(review.reviewedBy) === String(req.user._id);
    if (!isOwner && !req.user.isAdmin) {
      req.flash("error", "You are not authorized to edit this review.");
      return res.redirect("/user");
    }

    const feedback = (req.body.feedback || "").trim();
    const cycle = (req.body.cycle || "").trim().slice(0, 60);
    const rating = parseRating(req.body.rating);

    if (!feedback) {
      req.flash("error", "Feedback cannot be empty.");
      return res.redirect("back");
    }

    if (rating === null) {
      req.flash("error", "Rating must be a whole number between 1 and 5.");
      return res.redirect("back");
    }

    review.feedback = feedback;
    review.cycle = cycle;
    review.rating = rating === undefined ? undefined : rating;
    await review.save();

    req.flash("success", "Review updated successfully.");
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in updating review:", err);
    req.flash("error", "Could not update review.");
    return res.redirect("/user");
  }
};

// Delete a review (author or admin only)
module.exports.deleteReview = async function (req, res) {
  try {
    if (!isValidId(req.params.id)) {
      req.flash("error", "Invalid review ID.");
      return res.redirect("/user");
    }

    const review = await Review.findById(req.params.id);
    if (!review) {
      req.flash("error", "Review not found.");
      return res.redirect("/user");
    }

    const isOwner = String(review.reviewedBy) === String(req.user._id);
    if (!isOwner && !req.user.isAdmin) {
      req.flash("error", "You are not authorized to delete this review.");
      return res.redirect("/user");
    }

    await User.findByIdAndUpdate(review.reviewedEmployee, {
      $pull: { reviews: review._id },
    });
    await Review.findByIdAndDelete(review._id);

    req.flash("success", "Review deleted successfully.");
    return res.redirect("/user");
  } catch (err) {
    console.error("Error in deleting review:", err);
    req.flash("error", "Could not delete review.");
    return res.redirect("/user");
  }
};
