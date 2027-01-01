
const express = require("express");

const router = express.Router();

const {
    verifyToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    submitComplaint,
    getMyComplaints,
    getPublicComplaints,
    getAllComplaints,
    getComplaintById,
    approveComplaint,
    rejectComplaint,
    assignComplaint,
    updateComplaintStatus,
    confirmResolution,
    closeComplaint,
    requestReopening,
    reviewReopeningRequest
} = require("../controllers/complaintController");

// --------------------------------------------------
// PUBLIC ROUTES
// --------------------------------------------------

// View approved public complaints
router.get(
    "/public",
    getPublicComplaints
);

// --------------------------------------------------
// CITIZEN ROUTES
// --------------------------------------------------

// Submit a complaint
router.post(
    "/",
    verifyToken,
    authorizeRoles("citizen"),
    submitComplaint
);

// View own complaints
router.get(
    "/",
    verifyToken,
    authorizeRoles("admin", "super_admin"),
    getAllComplaints
);

router.get(
    "/my",
    verifyToken,
    authorizeRoles("citizen"),
    getMyComplaints
);

// Confirm or dispute resolution
router.patch(
    "/:id/confirm-resolution",
    verifyToken,
    authorizeRoles("citizen"),
    confirmResolution
);

// Request reopening
router.post(
    "/:id/reopen",
    verifyToken,
    authorizeRoles("citizen"),
    requestReopening
);

// --------------------------------------------------
// ADMIN ROUTES
// --------------------------------------------------

// Approve complaint
router.patch(
    "/:id/approve",
    verifyToken,
    authorizeRoles("admin", "super_admin"),
    approveComplaint
);

// Reject complaint
router.patch(
    "/:id/reject",
    verifyToken,
    authorizeRoles("admin", "super_admin"),
    rejectComplaint
);

// Assign complaint
router.patch(
    "/:id/assign",
    verifyToken,
    authorizeRoles("admin", "super_admin"),
    assignComplaint
);

// Close complaint after citizen confirmation
router.patch(
    "/:id/close",
    verifyToken,
    authorizeRoles("admin", "super_admin"),
    closeComplaint
);

// Review reopening request
router.patch(
    "/:id/reopening/:requestId/review",
    verifyToken,
    authorizeRoles("admin", "super_admin"),
    reviewReopeningRequest
);

// --------------------------------------------------
// OFFICER ROUTES
// --------------------------------------------------

// Update complaint status
router.patch(
    "/:id/status",
    verifyToken,
    authorizeRoles("officer"),
    updateComplaintStatus
);

// --------------------------------------------------
// SHARED AUTHENTICATED ROUTE
// --------------------------------------------------

// View a complaint by ID.
// Controller checks citizen ownership.
router.get(
    "/:id",
    verifyToken,
    authorizeRoles("citizen", "officer", "admin", "super_admin"),
    getComplaintById
);

module.exports = router;
