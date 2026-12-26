const express = require("express");
const passport = require("passport");
const router = express.Router();

const reviewController = require("../controllers/review_controller");

router.post(
  "/reviewer",
  passport.checkAdmin,
  reviewController.addReviewer
);
router.post("/add", passport.checkAuthentication, reviewController.addReview);
router.get(
  "/update/:id",
  passport.checkAuthentication,
  reviewController.updateView
);
router.post(
  "/update-review/:id",
  passport.checkAuthentication,
  reviewController.updateReview
);
router.post(
  "/delete/:id",
  passport.checkAuthentication,
  reviewController.deleteReview
);
router.get("/:id", passport.checkAuthentication, reviewController.reviewHome);

module.exports = router;
