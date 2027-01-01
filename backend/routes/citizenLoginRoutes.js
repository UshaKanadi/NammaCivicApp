
const express = require("express");
const jwt = require("jsonwebtoken");

const router = express.Router();

const User = require("../models/User");
const { comparePassword } = require("../utils/passwordUtils");

// Citizen Login API
router.post("/login", async (req, res) => {
    try {
        const { identifier, password } = req.body || {};

        // 1. Validate input
        if (
            typeof identifier !== "string" ||
            !identifier.trim() ||
            typeof password !== "string" ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: "Email/mobile number and password are required."
            });
        }

        const loginIdentifier = identifier.trim();

        // 2. Find citizen using email or mobile
        const user = await User.findOne({
            $or: [
                { email: loginIdentifier.toLowerCase() },
                { mobile: loginIdentifier }
            ],
            role: "citizen"
        });

        // 3. Check credentials
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/mobile number or password."
            });
        }

        const passwordMatch = await comparePassword(
            password,
            user.password
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email/mobile number or password."
            });
        }

        // 4. Check account status
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive. Please contact support."
            });
        }

        // 5. Check both verifications
        if (!user.isEmailVerified ||
            (process.env.SMS_OTP_ENABLED === "true" && !user.isMobileVerified)) {
            return res.status(403).json({
                success: false,
                message: "Please complete email and mobile verification."
            });
        }

        // 6. Check JWT configuration
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        // 7. Generate JWT
        const token = jwt.sign(
            {
                id: user._id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "24h"
            }
        );

        // 8. Return citizen details without password
        return res.status(200).json({
            success: true,
            message: "Citizen login successful!",
            data: {
                user: {
                    id: user._id,
                    fullName: user.fullName,
                    email: user.email,
                    mobile: user.mobile,
                    role: user.role,
                    preferredLanguage: user.preferredLanguage
                },
                token
            }
        });

    } catch (error) {
        console.error("Citizen login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "An internal server error occurred."
        });
    }
});

module.exports = router;
