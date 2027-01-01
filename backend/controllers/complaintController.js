const mongoose = require("mongoose");

const Complaint = require("../models/Complaint");
const ComplaintAccess = require("../models/ComplaintAccess");
const Locality = require("../models/Locality");
const Department = require("../models/Department");

const generateComplaintId = require("../utils/complaintIdGenerator");
const {
    calculateSLADeadline
} = require("../utils/slaUtils");

const {
    createNotification
} = require("../utils/notificationUtils");

// Get the logged-in user's ID from the authentication middleware.
const getUserId = (req) => {
    return req.user?.id || req.user?._id;
};

// Add a status-history entry using the exact Complaint.js structure.
const addStatusHistory = (
    complaint,
    fromStatus,
    toStatus,
    changedBy,
    note = ""
) => {
    complaint.statusHistory.push({
        fromStatus,
        toStatus,
        changedBy: changedBy || null,
        note
    });

    complaint.status = toStatus;
};

// Keep notification failures from cancelling the main complaint operation.
const sendNotification = async (data) => {
    try {
        await createNotification(data);
    } catch (error) {
        console.error("Notification creation failed:", error.message);
    }
};

// Validate MongoDB IDs.
const isValidId = (id) => mongoose.Types.ObjectId.isValid(id);

// Check whether the logged-in citizen owns a complaint.
const citizenHasAccess = async (citizenId, complaintId) => {
    return ComplaintAccess.exists({
        citizen: citizenId,
        complaint: complaintId
    });
};

// --------------------------------------------------
// 1. CITIZEN: SUBMIT A COMPLAINT
// --------------------------------------------------

const submitComplaint = async (req, res) => {
    try {
        const citizenId = getUserId(req);

        const {
            title,
            description,
            category,
            locality,
            address,
            latitude,
            longitude,
            images,
            priority
        } = req.body;

        if (
            !title ||
            !description ||
            !category ||
            !locality ||
            !address
        ) {
            return res.status(400).json({
                message: "Please provide all required complaint details."
            });
        }

        if (!isValidId(locality)) {
            return res.status(400).json({
                message: "Invalid locality ID."
            });
        }

        if (!Array.isArray(images) || images.length < 2) {
            return res.status(400).json({
                message: "At least two complaint images are required."
            });
        }

        const validImages = images.every(
            (image) =>
                image &&
                typeof image.url === "string" &&
                image.url.trim() !== ""
        );

        if (!validImages) {
            return res.status(400).json({
                message: "Every image must contain a valid URL."
            });
        }

        const localityRecord = await Locality.findOne({
            _id: locality,
            isActive: true
        });

        if (!localityRecord) {
            return res.status(404).json({
                message: "Locality not found or inactive."
            });
        }

        const complaintId = await generateComplaintId();

        const complaint = await Complaint.create({
            complaintId,
            title: title.trim(),
            description: description.trim(),
            category: category.trim(),
            locality: localityRecord._id,
            address: address.trim(),

            location: {
                latitude:
                    latitude !== undefined && latitude !== ""
                        ? Number(latitude)
                        : null,
                longitude:
                    longitude !== undefined && longitude !== ""
                        ? Number(longitude)
                        : null
            },

            images: images.map((image) => ({
                url: image.url.trim(),
                publicId: image.publicId || null
            })),

            priority: priority || "Medium",
            status: "Submitted",
            publicationStatus: "Pending",

            statusHistory: [
                {
                    fromStatus: null,
                    toStatus: "Submitted",
                    changedBy: citizenId,
                    note: "Complaint submitted by citizen."
                }
            ]
        });

        // Keep citizen ownership outside the public Complaint document.
        await ComplaintAccess.create({
            citizen: citizenId,
            complaint: complaint._id
        });

        await sendNotification({
            recipient: citizenId,
            complaint: complaint._id,
            type: "complaint_submitted",
            title: "Complaint submitted",
            message: `Your complaint ${complaint.complaintId} has been submitted for review.`
        });

        return res.status(201).json({
            message: "Complaint submitted successfully.",
            complaint: {
                _id: complaint._id,
                complaintId: complaint.complaintId,
                title: complaint.title,
                status: complaint.status,
                publicationStatus: complaint.publicationStatus,
                createdAt: complaint.createdAt
            }
        });
    } catch (error) {
        console.error("Submit complaint error:", error);

        return res.status(500).json({
            message: "Unable to submit complaint.",
            error: error.message
        });
    }
};

// --------------------------------------------------
// 2. CITIZEN: VIEW THEIR OWN COMPLAINTS
// --------------------------------------------------

const getMyComplaints = async (req, res) => {
    try {
        const citizenId = getUserId(req);

        const accessRecords = await ComplaintAccess.find({
            citizen: citizenId
        }).select("complaint");

        const complaintIds = accessRecords.map(
            (record) => record.complaint
        );

        const complaints = await Complaint.find({
            _id: { $in: complaintIds }
        })
            .populate("locality", "name code city")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            count: complaints.length,
            complaints
        });
    } catch (error) {
        console.error("Get my complaints error:", error);

        return res.status(500).json({
            message: "Unable to retrieve your complaints."
        });
    }
};

// --------------------------------------------------
// 3. PUBLIC: VIEW APPROVED COMPLAINTS
// --------------------------------------------------

const getPublicComplaints = async (req, res) => {
    try {
        const {
            category,
            locality,
            status,
            page = 1,
            limit = 10
        } = req.query;

        const filter = {
            publicationStatus: "Approved"
        };

        if (category) {
            filter.category = category;
        }

        if (locality && isValidId(locality)) {
            filter.locality = locality;
        }

        // Do not allow public access to unpublished complaints.
        const publicStatuses = [
            "Submitted",
            "Under Review",
            "Assigned",
            "In Progress",
            "Resolved",
            "Closed"
        ];

        if (status && publicStatuses.includes(status)) {
            filter.status = status;
        }

        const pageNumber = Math.max(Number(page), 1);
        const pageSize = Math.min(Math.max(Number(limit), 1), 50);

        const [complaints, total] = await Promise.all([
            Complaint.find(filter)
                .select(
                    "complaintId title description category locality address location images priority status createdAt publishedAt resolution.description resolution.evidence resolution.resolvedAt"
                )
                .populate("locality", "name code city")
                .sort({ publishedAt: -1 })
                .skip((pageNumber - 1) * pageSize)
                .limit(pageSize),

            Complaint.countDocuments(filter)
        ]);

        return res.status(200).json({
            total,
            page: pageNumber,
            pages: Math.ceil(total / pageSize),
            complaints
        });
    } catch (error) {
        console.error("Get public complaints error:", error);

        return res.status(500).json({
            message: "Unable to retrieve public complaints."
        });
    }
};

// --------------------------------------------------
// 4. VIEW ONE COMPLAINT
// Citizen must own it; staff access is controlled by routes.
// --------------------------------------------------

// Admin list of every complaint
const getAllComplaints = async (req, res) => {
    try {
        const complaints = await Complaint.find()
            .populate("locality", "name code city")
            .sort({ createdAt: -1 });

        return res.status(200).json({ count: complaints.length, complaints });
    } catch (error) {
        console.error("Get all complaints error:", error);
        return res.status(500).json({ message: "Unable to retrieve complaints." });
    }
};

const getComplaintById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid complaint ID."
            });
        }

        const complaint = await Complaint.findById(id)
            .populate("locality", "name code city")
            .populate("department", "name code")
            .populate("assignedDepartment", "name code")
            .populate("assignedOfficer", "fullName");

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        const userId = getUserId(req);
        const userRole = req.user?.role;

        // Citizens can only view their own complaints.
if (userRole === "citizen") {
    const hasAccess = await citizenHasAccess(userId, id);

    if (!hasAccess) {
        return res.status(403).json({
            message: "You do not have access to this complaint."
        });
    }
}

// Citizens can only view their own complaints.
if (userRole === "citizen") {
    const hasAccess = await citizenHasAccess(userId, id);

    if (!hasAccess) {
        return res.status(403).json({
            message: "You do not have access to this complaint."
        });
    }
}

    // Officers can only view complaints assigned to them.
    if (userRole === "officer") {
        if (
            !complaint.assignedOfficer ||
            String(complaint.assignedOfficer._id || complaint.assignedOfficer) !==
                String(userId)
        ) {
            return res.status(403).json({
                message: "You can only view complaints assigned to you."
            });
        }
    }
        return res.status(200).json({ complaint });
    } catch (error) {
        console.error("Get complaint error:", error);

        return res.status(500).json({
            message: "Unable to retrieve complaint."
        });
    }
};

// --------------------------------------------------
// 5. ADMIN: APPROVE A COMPLAINT FOR PUBLICATION
// --------------------------------------------------

const approveComplaint = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = getUserId(req);

        if (!isValidId(id)) {
            return res.status(400).json({
                message: "Invalid complaint ID."
            });
        }

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        if (complaint.publicationStatus !== "Pending") {
            return res.status(400).json({
                message: "This complaint has already been reviewed."
            });
        }

        complaint.publicationStatus = "Approved";
        complaint.reviewedBy = adminId;
        complaint.reviewedAt = new Date();
        complaint.publishedAt = new Date();

        await complaint.save();

        const accessRecords = await ComplaintAccess.find({
            complaint: complaint._id
        }).select("citizen");

        for (const record of accessRecords) {
            await sendNotification({
                recipient: record.citizen,
                complaint: complaint._id,
                type: "complaint_approved",
                title: "Complaint approved",
                message: `Your complaint ${complaint.complaintId} has been approved for publication.`
            });
        }

        return res.status(200).json({
            message: "Complaint approved successfully.",
            complaint
        });
    } catch (error) {
        console.error("Approve complaint error:", error);

        return res.status(500).json({
            message: "Unable to approve complaint."
        });
    }
};

// --------------------------------------------------
// 6. ADMIN: REJECT A COMPLAINT
// --------------------------------------------------

const rejectComplaint = async (req, res) => {
    try {
        const { id } = req.params;
        const { rejectionReason, rejectionExplanation } = req.body;
        const adminId = getUserId(req);

        const allowedReasons = [
            "Duplicate complaint",
            "Insufficient information",
            "Outside municipal jurisdiction",
            "Invalid or misleading report",
            "Other"
        ];

        if (!allowedReasons.includes(rejectionReason)) {
            return res.status(400).json({
                message: "Please select a valid rejection reason."
            });
        }

        if (
            !rejectionExplanation ||
            !rejectionExplanation.trim()
        ) {
            return res.status(400).json({
                message: "A written rejection explanation is required."
            });
        }

        if (rejectionExplanation.trim().length > 1000) {
            return res.status(400).json({
                message: "Rejection explanation cannot exceed 1000 characters."
            });
        }

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        if (complaint.publicationStatus !== "Pending") {
            return res.status(400).json({
                message: "This complaint has already been reviewed."
            });
        }

        const previousStatus = complaint.status;

        complaint.publicationStatus = "Rejected";
        complaint.rejectionReason = rejectionReason;
        complaint.rejectionExplanation =
            rejectionExplanation.trim();
        complaint.reviewedBy = adminId;
        complaint.reviewedAt = new Date();

        addStatusHistory(
            complaint,
            previousStatus,
            "Rejected",
            adminId,
            rejectionExplanation.trim()
        );

        await complaint.save();

        const accessRecords = await ComplaintAccess.find({
            complaint: complaint._id
        }).select("citizen");

        for (const record of accessRecords) {
            await sendNotification({
                recipient: record.citizen,
                complaint: complaint._id,
                type: "complaint_rejected",
                title: "Complaint rejected",
                message: `Your complaint ${complaint.complaintId} was rejected. Reason: ${rejectionReason}.`
            });
        }

        return res.status(200).json({
            message: "Complaint rejected.",
            complaint
        });
    } catch (error) {
        console.error("Reject complaint error:", error);

        return res.status(500).json({
            message: "Unable to reject complaint."
        });
    }
};

// --------------------------------------------------
// 7. ADMIN: ASSIGN COMPLAINT
// Officer is always taken from Locality.assignedOfficer.
// --------------------------------------------------

const assignComplaint = async (req, res) => {
    try {
        const { id } = req.params;
        const { departmentId } = req.body;
        const adminId = getUserId(req);

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        if (complaint.publicationStatus !== "Approved") {
            return res.status(400).json({
                message: "Only approved complaints can be assigned."
            });
        }

        if (
            complaint.status === "Resolved" ||
            complaint.status === "Closed" ||
            complaint.status === "Rejected"
        ) {
            return res.status(400).json({
                message: "This complaint cannot be assigned in its current status."
            });
        }

        const locality = await Locality.findById(
            complaint.locality
        );

        if (!locality || !locality.isActive) {
            return res.status(400).json({
                message: "The complaint locality is unavailable."
            });
        }

        if (!locality.assignedOfficer) {
            return res.status(400).json({
                message: "No officer is assigned to this locality yet."
            });
        }

        let department = null;

        if (departmentId) {
            if (!isValidId(departmentId)) {
                return res.status(400).json({
                    message: "Invalid department ID."
                });
            }

            department = await Department.findOne({
                _id: departmentId,
                isActive: true
            });

            if (!department) {
                return res.status(404).json({
                    message: "Department not found or inactive."
                });
            }
        }

        const previousStatus = complaint.status;

        complaint.assignedOfficer = locality.assignedOfficer;
        complaint.assignedDepartment = department
            ? department._id
            : null;

        complaint.assignedAt = new Date();

        // Start the 15-calendar-day SLA when the complaint is assigned.
        complaint.sla.startedAt = new Date();
        complaint.sla.dueAt = calculateSLADeadline(
            complaint.sla.startedAt
        );
        complaint.sla.breachedAt = null;

        addStatusHistory(
            complaint,
            previousStatus,
            "Assigned",
            adminId,
            "Complaint assigned to the officer responsible for this locality."
        );

        await complaint.save();

        await sendNotification({
            recipient: locality.assignedOfficer,
            complaint: complaint._id,
            type: "complaint_assigned",
            title: "New complaint assigned",
            message: `Complaint ${complaint.complaintId} has been assigned to your locality.`
        });

        const accessRecords = await ComplaintAccess.find({
            complaint: complaint._id
        }).select("citizen");

        for (const record of accessRecords) {
            await sendNotification({
                recipient: record.citizen,
                complaint: complaint._id,
                type: "complaint_assigned",
                title: "Complaint assigned",
                message: `Your complaint ${complaint.complaintId} has been assigned to the responsible locality officer.`
            });
        }

        return res.status(200).json({
            message: "Complaint assigned successfully.",
            complaint
        });
    } catch (error) {
        console.error("Assign complaint error:", error);

        return res.status(500).json({
            message: "Unable to assign complaint."
        });
    }
};

// --------------------------------------------------
// 8. OFFICER: UPDATE COMPLAINT STATUS
// Supports In Progress and Resolved.
// --------------------------------------------------

const updateComplaintStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, note, resolutionDescription, evidence } =
            req.body;

        const officerId = getUserId(req);

        const allowedStatuses = [
            "In Progress",
            "Resolved"
        ];

        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({
                message: "Only In Progress or Resolved can be set through this endpoint."
            });
        }

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        if (
            !complaint.assignedOfficer ||
            String(complaint.assignedOfficer) !== String(officerId)
        ) {
            return res.status(403).json({
                message: "This complaint is not assigned to you."
            });
        }

        if (complaint.publicationStatus !== "Approved") {
            return res.status(400).json({
                message: "Only approved complaints can be updated."
            });
        }

        const validTransitions = {
            Assigned: ["In Progress"],
            "In Progress": ["Resolved"]
        };

        if (
            !validTransitions[complaint.status] ||
            !validTransitions[complaint.status].includes(status)
        ) {
            return res.status(400).json({
                message: `Cannot change complaint status from ${complaint.status} to ${status}.`
            });
        }

        if (status === "Resolved") {
            if (
                !resolutionDescription ||
                !resolutionDescription.trim()
            ) {
                return res.status(400).json({
                    message: "Resolution description is required."
                });
            }

            if (
                evidence !== undefined &&
                !Array.isArray(evidence)
            ) {
                return res.status(400).json({
                    message: "Resolution evidence must be an array."
                });
            }

            complaint.resolution.description =
                resolutionDescription.trim();

            complaint.resolution.evidence = (evidence || []).map(
                (image) => ({
                    url: image.url,
                    publicId: image.publicId || null
                })
            );

            complaint.resolution.resolvedBy = officerId;
            complaint.resolution.resolvedAt = new Date();

            complaint.citizenConfirmation.status = "Pending";
            complaint.citizenConfirmation.confirmedAt = null;
        }

        const previousStatus = complaint.status;

        addStatusHistory(
            complaint,
            previousStatus,
            status,
            officerId,
            note || ""
        );

        await complaint.save();

        const accessRecords = await ComplaintAccess.find({
            complaint: complaint._id
        }).select("citizen");

        for (const record of accessRecords) {
            await sendNotification({
                recipient: record.citizen,
                complaint: complaint._id,
                type:
                    status === "Resolved"
                        ? "complaint_resolved"
                        : "status_updated",
                title:
                    status === "Resolved"
                        ? "Complaint marked as resolved"
                        : "Complaint status updated",
                message:
                    status === "Resolved"
                        ? `Complaint ${complaint.complaintId} has been marked as resolved. Please confirm whether the issue has been fixed.`
                        : `Complaint ${complaint.complaintId} is now In Progress.`
            });
        }

        return res.status(200).json({
            message: `Complaint status updated to ${status}.`,
            complaint
        });
    } catch (error) {
        console.error("Update complaint status error:", error);

        return res.status(500).json({
            message: "Unable to update complaint status."
        });
    }
};

// --------------------------------------------------
// 9. CITIZEN: CONFIRM RESOLUTION
// --------------------------------------------------

const confirmResolution = async (req, res) => {
    try {
        const { id } = req.params;
        const { confirmation, reason, evidence } = req.body;
        const citizenId = getUserId(req);

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        const hasAccess = await citizenHasAccess(
            citizenId,
            complaint._id
        );

        if (!hasAccess) {
            return res.status(403).json({
                message: "You do not have access to this complaint."
            });
        }

        if (complaint.status !== "Resolved") {
            return res.status(400).json({
                message: "Only resolved complaints can be confirmed."
            });
        }

        if (complaint.citizenConfirmation.status !== "Pending") {
            return res.status(400).json({
                message: "Resolution has already been confirmed or disputed."
            });
        }

        if (confirmation === "Confirmed") {
            complaint.citizenConfirmation.status = "Confirmed";
            complaint.citizenConfirmation.confirmedAt = new Date();

            await complaint.save();

            return res.status(200).json({
                message: "Resolution confirmed. The complaint is now awaiting admin closure.",
                complaint
            });
        }

        if (confirmation === "Not Resolved") {
            if (!reason || !reason.trim()) {
                return res.status(400).json({
                    message: "Please explain why the issue is not resolved."
                });
            }

            if (
                evidence !== undefined &&
                !Array.isArray(evidence)
            ) {
                return res.status(400).json({
                    message: "Evidence must be an array."
                });
            }

            complaint.citizenConfirmation.status = "Not Resolved";
            complaint.citizenConfirmation.confirmedAt = new Date();

            complaint.reopeningRequests.push({
                reason: reason.trim(),
                evidence: (evidence || []).map((image) => ({
                    url: image.url,
                    publicId: image.publicId || null
                })),
                requestedBy: citizenId,
                status: "Pending"
            });

            await complaint.save();

            return res.status(200).json({
                message: "Your concern has been sent to the admin for review.",
                complaint
            });
        }

        return res.status(400).json({
            message: "Confirmation must be Confirmed or Not Resolved."
        });
    } catch (error) {
        console.error("Confirm resolution error:", error);

        return res.status(500).json({
            message: "Unable to process resolution confirmation."
        });
    }
};

// --------------------------------------------------
// 10. ADMIN: CLOSE A CONFIRMED COMPLAINT
// --------------------------------------------------

const closeComplaint = async (req, res) => {
    try {
        const { id } = req.params;
        const adminId = getUserId(req);

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        if (complaint.status !== "Resolved") {
            return res.status(400).json({
                message: "Only resolved complaints can be closed."
            });
        }

        if (
            complaint.citizenConfirmation.status !== "Confirmed"
        ) {
            return res.status(400).json({
                message: "Citizen confirmation is required before closing the complaint."
            });
        }

        addStatusHistory(
            complaint,
            "Resolved",
            "Closed",
            adminId,
            "Complaint manually closed by admin after citizen confirmation."
        );

        complaint.closedBy = adminId;
        complaint.closedAt = new Date();

        await complaint.save();

        const accessRecords = await ComplaintAccess.find({
            complaint: complaint._id
        }).select("citizen");

        for (const record of accessRecords) {
            await sendNotification({
                recipient: record.citizen,
                complaint: complaint._id,
                type: "complaint_closed",
                title: "Complaint closed",
                message: `Your complaint ${complaint.complaintId} has been closed.`
            });
        }

        return res.status(200).json({
            message: "Complaint closed successfully.",
            complaint
        });
    } catch (error) {
        console.error("Close complaint error:", error);

        return res.status(500).json({
            message: "Unable to close complaint."
        });
    }
};

// --------------------------------------------------
// 11. CITIZEN: REQUEST REOPENING
// Allowed within 15 days of resolution/closure.
// --------------------------------------------------

const requestReopening = async (req, res) => {
    try {
        const { id } = req.params;
        const { reason, evidence } = req.body;
        const citizenId = getUserId(req);

        if (!reason || !reason.trim()) {
            return res.status(400).json({
                message: "A reason for reopening is required."
            });
        }

        if (
            evidence !== undefined &&
            !Array.isArray(evidence)
        ) {
            return res.status(400).json({
                message: "Evidence must be an array."
            });
        }

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        const hasAccess = await citizenHasAccess(
            citizenId,
            complaint._id
        );

        if (!hasAccess) {
            return res.status(403).json({
                message: "You do not have access to this complaint."
            });
        }

        if (
            complaint.status !== "Resolved" &&
            complaint.status !== "Closed"
        ) {
            return res.status(400).json({
                message: "Only resolved or closed complaints can be reopened."
            });
        }

        const referenceDate =
            complaint.closedAt ||
            complaint.resolution.resolvedAt;

        if (!referenceDate) {
            return res.status(400).json({
                message: "The complaint does not have a valid resolution date."
            });
        }

        const daysSinceResolution =
            (Date.now() - new Date(referenceDate).getTime()) /
            (1000 * 60 * 60 * 24);

        if (daysSinceResolution > 15 || daysSinceResolution < 0) {
            return res.status(400).json({
                message: "The 15-day reopening period has expired."
            });
        }

        const hasPendingRequest = complaint.reopeningRequests.some(
            (request) => request.status === "Pending"
        );

        if (hasPendingRequest) {
            return res.status(400).json({
                message: "A reopening request is already pending."
            });
        }

        complaint.reopeningRequests.push({
            reason: reason.trim(),
            evidence: (evidence || []).map((image) => ({
                url: image.url,
                publicId: image.publicId || null
            })),
            requestedBy: citizenId,
            status: "Pending"
        });

        await complaint.save();

        return res.status(201).json({
            message: "Reopening request submitted for admin review.",
            complaint
        });
    } catch (error) {
        console.error("Request reopening error:", error);

        return res.status(500).json({
            message: "Unable to submit reopening request."
        });
    }
};

// --------------------------------------------------
// 12. ADMIN: REVIEW A REOPENING REQUEST
// --------------------------------------------------

const reviewReopeningRequest = async (req, res) => {
    try {
        const { id, requestId } = req.params;
        const { decision, reviewExplanation } = req.body;
        const adminId = getUserId(req);

        if (!["Approved", "Rejected"].includes(decision)) {
            return res.status(400).json({
                message: "Decision must be Approved or Rejected."
            });
        }

        if (
            !reviewExplanation ||
            !reviewExplanation.trim()
        ) {
            return res.status(400).json({
                message: "A review explanation is required."
            });
        }

        const complaint = await Complaint.findById(id);

        if (!complaint) {
            return res.status(404).json({
                message: "Complaint not found."
            });
        }

        const reopeningRequest =
            complaint.reopeningRequests.id(requestId);

        if (!reopeningRequest) {
            return res.status(404).json({
                message: "Reopening request not found."
            });
        }

        if (reopeningRequest.status !== "Pending") {
            return res.status(400).json({
                message: "This reopening request has already been reviewed."
            });
        }

        reopeningRequest.status = decision;
        reopeningRequest.reviewedBy = adminId;
        reopeningRequest.reviewExplanation =
            reviewExplanation.trim();
        reopeningRequest.reviewedAt = new Date();

        if (decision === "Approved") {
            const previousStatus = complaint.status;

            addStatusHistory(
                complaint,
                previousStatus,
                "In Progress",
                adminId,
                "Reopening request approved: " +
                    reviewExplanation.trim()
            );

            complaint.closedBy = null;
            complaint.closedAt = null;

            complaint.citizenConfirmation.status = "Pending";
            complaint.citizenConfirmation.confirmedAt = null;

            // The existing assigned officer remains responsible.
            // If no officer is assigned, admin must assign the complaint again.
        }

        await complaint.save();

        const requester = reopeningRequest.requestedBy;

        await sendNotification({
            recipient: requester,
            complaint: complaint._id,
            type:
                decision === "Approved"
                    ? "complaint_reopened"
                    : "general",
            title:
                decision === "Approved"
                    ? "Reopening request approved"
                    : "Reopening request rejected",
            message:
                decision === "Approved"
                    ? `Your complaint ${complaint.complaintId} has been reopened.`
                    : `Your reopening request for complaint ${complaint.complaintId} was rejected.`
        });

        return res.status(200).json({
            message: `Reopening request ${decision.toLowerCase()}.`,
            complaint
        });
    } catch (error) {
        console.error("Review reopening request error:", error);

        return res.status(500).json({
            message: "Unable to review reopening request."
        });
    }
};

// --------------------------------------------------
// EXPORT CONTROLLERS
// --------------------------------------------------

module.exports = {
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
};