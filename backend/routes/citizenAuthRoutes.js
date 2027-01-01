
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");

const router = express.Router();

const User = require("../models/User");
const PendingRegistration = require("../models/PendingRegistration");
const OTPChallenge = require("../models/OTPChallenge");

const { hashPassword } = require("../utils/passwordUtils");
const { sendEmailOTP } = require("../services/emailService");

const {
    createRegistrationOTPChallenges,
    createOTPChallenge,
    verifyOTPChallenge,
    canResendOTP
} = require("../services/otpService");

// Development-only OTP visibility
const isDevelopmentOTPEnabled =
    process.env.NODE_ENV !== "production" &&
    process.env.OTP_DEBUG === "true";

// ==================================================
// 1. CITIZEN REGISTRATION
// ==================================================

// No SMS provider is integrated yet. Set SMS_OTP_ENABLED=true only after adding one.
const isSMSEnabled = () => process.env.SMS_OTP_ENABLED === "true";

router.post("/register", async (req, res) => {
    try {
        const {
            fullName,
            email,
            mobile,
            password,
            confirmPassword,
            address,
            locality,
            preferredLanguage
        } = req.body || {};

        // Validate required fields
        const requiredFields = [
            fullName,
            email,
            mobile,
            password,
            confirmPassword,
            address,
            locality,
            preferredLanguage
        ];

        if (
            requiredFields.some(
                value => typeof value !== "string" || !value.trim()
            )
        ) {
            return res.status(400).json({
                success: false,
                message: "All registration fields are required."
            });
        }

        // Normalize input
        const normalizedName = fullName.trim();
        const normalizedEmail = email.trim().toLowerCase();
        const normalizedMobile = mobile.trim();
        const normalizedAddress = address.trim();
        const normalizedLocality = locality.trim();
        const normalizedLanguage = preferredLanguage.trim();

        // Validate input lengths
        if (normalizedName.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Full name cannot exceed 100 characters."
            });
        }

        if (normalizedEmail.length > 254) {
            return res.status(400).json({
                success: false,
                message: "Email address is too long."
            });
        }

        if (normalizedAddress.length > 300) {
            return res.status(400).json({
                success: false,
                message: "Address cannot exceed 300 characters."
            });
        }

        if (normalizedLocality.length > 100) {
            return res.status(400).json({
                success: false,
                message: "Locality cannot exceed 100 characters."
            });
        }

        // Validate full name
        if (!/^[\p{L}\s.'-]+$/u.test(normalizedName)) {
            return res.status(400).json({
                success: false,
                message: "Full name contains invalid characters."
            });
        }

        // Validate address and locality
        if (normalizedAddress.length < 5) {
            return res.status(400).json({
                success: false,
                message: "Please enter a more complete address."
            });
        }

        if (normalizedLocality.length < 2) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid locality."
            });
        }

        // Validate email
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid email address."
            });
        }

        // Validate Indian mobile number
        if (!/^[6-9]\d{9}$/.test(normalizedMobile)) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid 10-digit mobile number."
            });
        }

        // Validate password
        const passwordRegex =
            /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!*?&])[A-Za-z\d@$!*?&]{8,}$/;

        if (!passwordRegex.test(password)) {
            return res.status(400).json({
                success: false,
                message:
                    "Password must contain at least 8 characters, including uppercase, lowercase, number and special character."
            });
        }

        // Confirm password
        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match."
            });
        }

        // Validate maximum password length
        if (password.length > 128) {
            return res.status(400).json({
                success: false,
                message: "Password cannot exceed 128 characters."
            });
        }

        // Reject leading or trailing spaces
        if (password !== password.trim()) {
            return res.status(400).json({
                success: false,
                message: "Password cannot begin or end with spaces."
            });
        }

        // Validate preferred language
        if (!["English", "Kannada"].includes(normalizedLanguage)) {
            return res.status(400).json({
                success: false,
                message: "Please select English or Kannada."
            });
        }

        // Check existing citizen
        const existingUser = await User.findOne({
            $or: [
                { email: normalizedEmail },
                { mobile: normalizedMobile }
            ]
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message:
                    "An account with this email or mobile number already exists."
            });
        }

        // Check existing pending registration
        const existingPending = await PendingRegistration.findOne({
            $or: [
                { email: normalizedEmail },
                { mobile: normalizedMobile }
            ]
        });

        if (existingPending) {
            const sameRegistration =
                existingPending.email === normalizedEmail &&
                existingPending.mobile === normalizedMobile;

            if (
                !sameRegistration ||
                existingPending.isFinalizing
            ) {
                return res.status(409).json({
                    success: false,
                    message:
                        "A registration using this email or mobile number is already in progress."
                });
            }

            await OTPChallenge.deleteMany({
                pendingRegistration: existingPending._id
            });

            await PendingRegistration.deleteOne({
                _id: existingPending._id
            });
        }

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Create temporary registration
        const pendingRegistration = await PendingRegistration.create({
            fullName: normalizedName,
            email: normalizedEmail,
            mobile: normalizedMobile,
            password: hashedPassword,
            address: normalizedAddress,
            locality: normalizedLocality,
            preferredLanguage: normalizedLanguage,
            expiresAt: new Date(Date.now() + 30 * 60 * 1000),
            isFinalizing: false
        });

        // Generate separate Email and SMS OTPs
        const otpData = createRegistrationOTPChallenges();
        const initialOTPSentAt = new Date();

        try {
            // Store only hashed OTPs in MongoDB
            await OTPChallenge.create([
                {
                    pendingRegistration: pendingRegistration._id,
                    channel: "email",
                    otpHash: otpData.challenges.email.otpHash,
                    expiresAt: new Date(
                        otpData.challenges.email.expiresAt
                    ),
                    cleanupAt: pendingRegistration.expiresAt,
                    lastSentAt: initialOTPSentAt
                },
                {
                    pendingRegistration: pendingRegistration._id,
                    channel: "sms",
                    otpHash: otpData.challenges.sms.otpHash,
                    expiresAt: new Date(
                        otpData.challenges.sms.expiresAt
                    ),
                    cleanupAt: pendingRegistration.expiresAt,
                    lastSentAt: initialOTPSentAt
                }
            ]);

            // ACTUALLY SEND EMAIL OTP
            await sendEmailOTP(
                normalizedEmail,
                otpData.delivery.emailOTP
            );

        } catch (error) {
            // Clean up registration if challenge creation
            // or email delivery fails
            await OTPChallenge.deleteMany({
                pendingRegistration: pendingRegistration._id
            });

            await PendingRegistration.deleteOne({
                _id: pendingRegistration._id
            });

            throw error;
        }

        return res.status(201).json({
            success: true,
            message:
                "Registration saved and email OTP sent successfully. SMS OTP challenge created.",
            data: {
                registrationId: pendingRegistration._id,
                email: normalizedEmail,
                mobile: normalizedMobile,
                expiresIn: "5 minutes",
                ...(isDevelopmentOTPEnabled && {
                    developmentOTP: otpData.delivery
                })
            }
        });

    } catch (error) {
        console.error("Registration error:", error.message);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message:
                    "An account or registration with this email or mobile number already exists."
            });
        }

        return res.status(500).json({
            success: false,
            message:
                "Registration could not be completed. Please try again."
        });
    }
});

// ==================================================
// 2. VERIFY EMAIL OR SMS OTP
// ==================================================

const verifyRegistrationOTP = async (req, res, channel) => {
    try {
        const { registrationId, otp } = req.body || {};

        if (
            typeof registrationId !== "string" ||
            !mongoose.Types.ObjectId.isValid(registrationId) ||
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp)
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "Valid registration ID and six-digit OTP are required."
            });
        }

        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is not configured.");
        }

        const pendingRegistration = await PendingRegistration.findById(
            registrationId
        );

        if (!pendingRegistration) {
            return res.status(404).json({
                success: false,
                message:
                    "Registration not found or expired. Please register again."
            });
        }

        if (pendingRegistration.expiresAt <= new Date()) {
            return res.status(410).json({
                success: false,
                message:
                    "Registration has expired. Please register again."
            });
        }

        if (pendingRegistration.isFinalizing) {
            return res.status(409).json({
                success: false,
                message:
                    "Registration completion is already in progress."
            });
        }

        // Atomically reserve one OTP verification attempt
        const challenge = await OTPChallenge.findOneAndUpdate(
            {
                pendingRegistration: registrationId,
                channel,
                isUsed: false,
                expiresAt: { $gt: new Date() },
                attempts: { $lt: 5 }
            },
            {
                $inc: { attempts: 1 }
            },
            {
                new: true
            }
        );

        if (!challenge) {
            const existingChallenge = await OTPChallenge.findOne({
                pendingRegistration: registrationId,
                channel
            });

            if (!existingChallenge) {
                return res.status(404).json({
                    success: false,
                    message:
                        "OTP challenge not found. Please request a new OTP."
                });
            }

            if (existingChallenge.isUsed) {
                return res.status(400).json({
                    success: false,
                    message: "This OTP has already been used."
                });
            }

            if (existingChallenge.expiresAt <= new Date()) {
                return res.status(400).json({
                    success: false,
                    message:
                        "OTP has expired. Please request a new OTP."
                });
            }

            if (existingChallenge.attempts >= 5) {
                return res.status(400).json({
                    success: false,
                    message: "Maximum OTP attempts exceeded."
                });
            }

            return res.status(409).json({
                success: false,
                message:
                    "OTP challenge changed. Please try again."
            });
        }

        // Verify OTP using the previous attempt count
        const result = verifyOTPChallenge(otp, {
            otpHash: challenge.otpHash,
            expiresAt: challenge.expiresAt,
            isUsed: challenge.isUsed,
            attempts: challenge.attempts - 1
        });

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: result.message,
                attemptsRemaining: Math.max(
                    0,
                    5 - challenge.attempts
                )
            });
        }

        // Atomically mark challenge as used
        const consumedChallenge = await OTPChallenge.findOneAndUpdate(
            {
                _id: challenge._id,
                isUsed: false,
                otpHash: challenge.otpHash
            },
            {
                $set: { isUsed: true }
            },
            {
                new: true
            }
        );

        if (!consumedChallenge) {
            return res.status(409).json({
                success: false,
                message:
                    "OTP challenge has already been used or changed. Please try again."
            });
        }

        // Check whether both channels are verified
        const allChallenges = await OTPChallenge.find({
            pendingRegistration: registrationId
        });

        const emailVerified = allChallenges.some(
            item => item.channel === "email" && item.isUsed
        );

        const smsVerified = allChallenges.some(
            item => item.channel === "sms" && item.isUsed
        );
        const smsSatisfied = smsVerified || !isSMSEnabled();

        if (!emailVerified || !smsSatisfied) {
            return res.status(200).json({
                success: true,
                message:
                    `${channel === "email" ? "Email" : "SMS"} OTP verified successfully.`,
                data: {
                    emailVerified,
                    mobileVerified: smsVerified,
                    registrationCompleted: false
                }
            });
        }

        // Atomically claim registration finalization
        const claimedRegistration =
            await PendingRegistration.findOneAndUpdate(
                {
                    _id: registrationId,
                    isFinalizing: { $ne: true },
                    expiresAt: { $gt: new Date() }
                },
                {
                    $set: { isFinalizing: true }
                },
                {
                    new: true
                }
            );

        if (!claimedRegistration) {
            return res.status(409).json({
                success: false,
                message:
                    "Registration completion is already being processed or has expired."
            });
        }

        try {
            // Create verified citizen account
            const newUser = await User.create({
                fullName: claimedRegistration.fullName,
                email: claimedRegistration.email,
                mobile: claimedRegistration.mobile,
                password: claimedRegistration.password,
                address: claimedRegistration.address,
                locality: claimedRegistration.locality,
                preferredLanguage:
                    claimedRegistration.preferredLanguage,
                role: "citizen",
                isEmailVerified: true,
                isMobileVerified: smsVerified
            });

            // Generate JWT
            const token = jwt.sign(
                {
                    id: newUser._id,
                    role: newUser.role
                },
                process.env.JWT_SECRET,
                {
                    expiresIn: "7d"
                }
            );

            // Delete temporary registration data
            await OTPChallenge.deleteMany({
                pendingRegistration: registrationId
            });

            await PendingRegistration.deleteOne({
                _id: registrationId
            });

            return res.status(201).json({
                success: true,
                message:
                    "Citizen registration completed successfully.",
                data: {
                    user: {
                        id: newUser._id,
                        fullName: newUser.fullName,
                        email: newUser.email,
                        mobile: newUser.mobile,
                        role: newUser.role,
                        preferredLanguage:
                            newUser.preferredLanguage,
                        isEmailVerified: newUser.isEmailVerified,
                        isMobileVerified: newUser.isMobileVerified
                    },
                    token
                }
            });

        } catch (error) {
            // Allow retry if finalization fails
            await PendingRegistration.updateOne(
                {
                    _id: registrationId,
                    isFinalizing: true
                },
                {
                    $set: { isFinalizing: false }
                }
            );

            if (error.code === 11000) {
                return res.status(409).json({
                    success: false,
                    message:
                        "An account with this email or mobile number already exists."
                });
            }

            throw error;
        }

    } catch (error) {
        console.error(
            `${channel} OTP verification error:`,
            error.message
        );

        return res.status(500).json({
            success: false,
            message:
                "An internal server error occurred."
        });
    }
};

// Email verification
router.post("/verify-email", (req, res) => {
    return verifyRegistrationOTP(req, res, "email");
});

// SMS verification
router.post("/verify-sms", (req, res) => {
    return verifyRegistrationOTP(req, res, "sms");
});

// ==================================================
// 3. RESEND EMAIL OR SMS OTP
// ==================================================

const resendRegistrationOTP = async (req, res, channel) => {
    try {
        const { registrationId } = req.body || {};

        if (
            typeof registrationId !== "string" ||
            !mongoose.Types.ObjectId.isValid(registrationId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid registration ID is required."
            });
        }

        const pendingRegistration = await PendingRegistration.findById(
            registrationId
        );

        if (!pendingRegistration) {
            return res.status(404).json({
                success: false,
                message:
                    "Registration not found or expired."
            });
        }

        if (pendingRegistration.expiresAt <= new Date()) {
            return res.status(410).json({
                success: false,
                message:
                    "Registration has expired. Please register again."
            });
        }

        if (pendingRegistration.isFinalizing) {
            return res.status(409).json({
                success: false,
                message:
                    "Registration completion is already in progress."
            });
        }

        const challenge = await OTPChallenge.findOne({
            pendingRegistration: registrationId,
            channel
        });

        if (!challenge) {
            return res.status(404).json({
                success: false,
                message:
                    "OTP challenge not found. Please register again."
            });
        }

        if (challenge.isUsed) {
            return res.status(400).json({
                success: false,
                message:
                    "This channel has already been verified."
            });
        }

        // Check resend cooldown
        const lastSentAt = challenge.lastSentAt
            ? new Date(challenge.lastSentAt).getTime()
            : null;

        if (!canResendOTP(lastSentAt)) {
            const elapsed = Date.now() - lastSentAt;
            const waitSeconds = Math.ceil(
                (60000 - elapsed) / 1000
            );

            return res.status(429).json({
                success: false,
                message:
                    "Please wait before requesting another OTP.",
                waitSeconds
            });
        }

        // Generate a new OTP
        const newOTP = createOTPChallenge();

        // Preserve previous challenge in case email delivery fails
        const previousChallenge = {
            otpHash: challenge.otpHash,
            expiresAt: challenge.expiresAt,
            attempts: challenge.attempts,
            isUsed: challenge.isUsed,
            lastSentAt: challenge.lastSentAt,
            cleanupAt: challenge.cleanupAt
        };

        // Update challenge with new hashed OTP
        challenge.otpHash = newOTP.challenge.otpHash;
        challenge.expiresAt = new Date(
            newOTP.challenge.expiresAt
        );
        challenge.attempts = 0;
        challenge.isUsed = false;
        challenge.lastSentAt = new Date();
        challenge.cleanupAt = pendingRegistration.expiresAt;

        await challenge.save();

        // Send email only for the email channel
        if (channel === "email") {
            try {
                await sendEmailOTP(
                    pendingRegistration.email,
                    newOTP.deliveryOTP
                );
            } catch (emailError) {
                // Restore previous challenge if delivery fails
                challenge.otpHash = previousChallenge.otpHash;
                challenge.expiresAt = previousChallenge.expiresAt;
                challenge.attempts = previousChallenge.attempts;
                challenge.isUsed = previousChallenge.isUsed;
                challenge.lastSentAt = previousChallenge.lastSentAt;
                challenge.cleanupAt = previousChallenge.cleanupAt;

                await challenge.save();

                throw emailError;
            }
        }

        return res.status(200).json({
            success: true,
            message:
                `${channel === "email" ? "Email OTP sent successfully." : "SMS OTP challenge renewed."}`,
            data: {
                expiresIn: "5 minutes",
                ...(isDevelopmentOTPEnabled && {
                    developmentOTP: newOTP.deliveryOTP
                })
            }
        });

    } catch (error) {
        console.error(
            `${channel} OTP resend error:`,
            error.message
        );

        return res.status(500).json({
            success: false,
            message:
                channel === "email"
                    ? "Unable to send email OTP. Please try again."
                    : "Unable to resend SMS OTP. Please try again."
        });
    }
};

// Email resend
router.post("/resend-email", (req, res) => {
    return resendRegistrationOTP(req, res, "email");
});

// SMS resend
router.post("/resend-sms", (req, res) => {
    return resendRegistrationOTP(req, res, "sms");
});

module.exports = router;
