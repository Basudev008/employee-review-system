const express = require("express");
const passport = require("passport");
const router = express.Router();

const adminController = require("../controllers/admin_controller");

// Add employee to logged-in admin's review queue
router.post(
  "/addtoreview/:id",
  passport.checkAdmin,
  adminController.addToReview
);

// Remove employee from logged-in user's own pending review queue
router.post(
  "/remove/:id",
  passport.checkAuthentication,
  adminController.removeFromReviewList
);

// Promote employee to admin
router.post("/add/:id", passport.checkAdmin, adminController.addAdmin);

// Revoke employee's admin privileges
router.post("/delete/:id", passport.checkAdmin, adminController.deleteAdmin);

// Delete an employee and clean up associated review references
router.post(
  "/delete-user/:id",
  passport.checkAdmin,
  adminController.deleteUser
);

module.exports = router;
