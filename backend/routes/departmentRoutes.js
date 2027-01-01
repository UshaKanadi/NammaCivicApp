const express = require("express");
const router = express.Router();

const Department = require("../models/Department");
const mongoose = require("mongoose");

const {
    verifyToken,
    authorizeRoles
} = require("../middleware/authMiddleware");

// All department routes require Admin or Super Admin access
router.use(
    verifyToken,
    authorizeRoles("admin", "super_admin")
);

// ========================================
// CREATE DEPARTMENT
// Super Admin and Admin only
// ========================================

router.post("/create", async (req, res) => {
    try {
        const {
            name,
            code,
            description
        } = req.body;

        // 1. Validate required fields
        if (!name || !code) {
            return res.status(400).json({
                success: false,
                message: "Department name and code are required."
            });
        }

        // 2. Normalize input
        const departmentName = name.trim();
        const departmentCode = code.trim().toUpperCase();

        // 3. Validate empty values
        if (!departmentName || !departmentCode) {
            return res.status(400).json({
                success: false,
                message: "Department name and code cannot be empty."
            });
        }

        // 4. Check duplicate department
        const existingDepartment = await Department.findOne({
            $or: [
                { name: departmentName },
                { code: departmentCode }
            ]
        });

        if (existingDepartment) {
            return res.status(409).json({
                success: false,
                message: "Department name or code already exists."
            });
        }

        // 5. Create department
        const department = await Department.create({
            name: departmentName,
            code: departmentCode,
            description: typeof description === "string" ? description.trim() : "",
            createdBy: req.user.id
        });

        // 6. Send response
        return res.status(201).json({
            success: true,
            message: "Department created successfully.",
            data: department
        });

    } catch (error) {
        console.error("Create department error:", error.message);

        // Handle duplicate key errors
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Department name or code already exists."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to create department."
        });
    }
});

// ========================================
// GET ALL DEPARTMENTS
// Super Admin and Admin only
// ========================================

router.get("/", async (req, res) => {
    try {
        const {
            search,
            status,
            page = 1,
            limit = 10
        } = req.query;

        // Build filter
        const filter = {};

        // Search by department name or code
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { code: { $regex: search, $options: "i" } }
            ];
        }

        // Filter by active/inactive status
        if (status === "active") {
            filter.isActive = true;
        } else if (status === "inactive") {
            filter.isActive = false;
        }

        // Pagination validation
        const currentPage = Math.max(1, parseInt(page, 10) || 1);
        const perPage = Math.min(
            100,
            Math.max(1, parseInt(limit, 10) || 10)
        );

        const skip = (currentPage - 1) * perPage;

        // Fetch departments
        const departments = await Department.find(filter)
            .populate("createdBy", "fullName email role")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(perPage);

        // Total matching departments
        const totalDepartments = await Department.countDocuments(filter);

        return res.status(200).json({
            success: true,
            message: "Departments retrieved successfully.",
            data: departments,
            pagination: {
                total: totalDepartments,
                currentPage,
                totalPages: Math.ceil(totalDepartments / perPage),
                limit: perPage
            }
        });

    } catch (error) {
        console.error("Get departments error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve departments."
        });
    }
});

// ========================================
// GET DEPARTMENT BY ID
// Super Admin and Admin only
// ========================================

router.get("/:departmentId", async (req, res) => {
    try {
        const { departmentId } = req.params;

        // Validate MongoDB ObjectId
        if (!mongoose.Types.ObjectId.isValid(departmentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid department ID."
            });
        }

        // Find department
        const department = await Department.findById(departmentId)
            .populate("createdBy", "fullName email role");

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Department retrieved successfully.",
            data: department
        });

    } catch (error) {
        console.error("Get department error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve department."
        });
    }
});

// ========================================
// UPDATE DEPARTMENT
// Super Admin and Admin only
// ========================================

router.patch("/:departmentId", async (req, res) => {
    try {
        const { departmentId } = req.params;
        const { name, code, description } = req.body;

        // 1. Validate department ID
        if (!mongoose.Types.ObjectId.isValid(departmentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid department ID."
            });
        }

        // 2. Check whether update fields are provided
        if (
            name === undefined &&
            code === undefined &&
            description === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one field to update."
            });
        }

        // 3. Validate field types
        if (
            (name !== undefined && typeof name !== "string") ||
            (code !== undefined && typeof code !== "string") ||
            (description !== undefined && typeof description !== "string")
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid department field values."
            });
        }

        // 4. Find department
        const department = await Department.findById(departmentId);

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found."
            });
        }

        // 5. Prepare updated values
        const updatedName = name !== undefined
            ? name.trim()
            : department.name;

        const updatedCode = code !== undefined
            ? code.trim().toUpperCase()
            : department.code;

        if (!updatedName || !updatedCode) {
            return res.status(400).json({
                success: false,
                message: "Department name and code cannot be empty."
            });
        }

        // 6. Check for duplicate name or code
        const duplicateDepartment = await Department.findOne({
            _id: { $ne: departmentId },
            $or: [
                { name: updatedName },
                { code: updatedCode }
            ]
        });

        if (duplicateDepartment) {
            return res.status(409).json({
                success: false,
                message: "Department name or code already exists."
            });
        }

        // 7. Update department
        department.name = updatedName;
        department.code = updatedCode;

        if (description !== undefined) {
            department.description = description.trim();
        }

        await department.save();

        return res.status(200).json({
            success: true,
            message: "Department updated successfully.",
            data: department
        });

    } catch (error) {
        console.error("Update department error:", error.message);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Department name or code already exists."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to update department."
        });
    }
});

// ========================================
// UPDATE DEPARTMENT STATUS
// Super Admin and Admin only
// ========================================

router.patch("/:departmentId/status", async (req, res) => {
    try {
        const { departmentId } = req.params;
        const { isActive } = req.body;

        // 1. Validate department ID
        if (!mongoose.Types.ObjectId.isValid(departmentId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid department ID."
            });
        }

        // 2. Validate status
        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false."
            });
        }

        // 3. Find department
        const department = await Department.findById(departmentId);

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found."
            });
        }

        // 4. Update status
        department.isActive = isActive;

        await department.save();

        return res.status(200).json({
            success: true,
            message: isActive
                ? "Department activated successfully."
                : "Department deactivated successfully.",
            data: department
        });

    } catch (error) {
        console.error("Department status update error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update department status."
        });
    }
});

module.exports = router;