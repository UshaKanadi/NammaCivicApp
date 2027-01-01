const express = require("express");
const User = require("../models/User");
const { hashPassword } = require("../utils/passwordUtils");
const { generateOTP, getOTPExpiry, hashOTP, verifyOTP } = require("../utils/otpUtils");
const { sendEmailOTP } = require("../services/emailService");

const router = express.Router();
const SENT = "If that email is registered, a 6-digit code has been sent to it.";

router.post("/forgot", async (req, res) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const user = email && (await User.findOne({ email }));
        const recentlySent = user?.resetSentAt && Date.now() - user.resetSentAt < 60000;

        if (user && user.isActive && !recentlySent) {
            const otp = generateOTP();
            await sendEmailOTP(user.email, otp);
            await User.updateOne({ _id: user._id }, {
                resetHash: hashOTP(otp),
                resetExpires: new Date(getOTPExpiry()),
                resetAttempts: 0,
                resetSentAt: new Date()
            });
        }

        return res.json({ success: true, message: SENT });
    } catch (error) {
        console.error("Forgot password error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to send the code." });
    }
});

router.post("/reset", async (req, res) => {
    try {
        const email = String(req.body?.email || "").trim().toLowerCase();
        const otp = String(req.body?.otp || "");
        const password = String(req.body?.newPassword || "");

        if (password.length < 8 || password.length > 128 || !/[A-Z]/.test(password) ||
            !/[a-z]/.test(password) || !/\d/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
            return res.status(400).json({
                success: false,
                message: "Password needs 8+ characters with uppercase, lowercase, number and symbol."
            });
        }

        // Count the attempt first, so parallel guesses cannot exceed the limit
        const user = await User.findOneAndUpdate(
            { email, resetExpires: { $gt: new Date() }, resetAttempts: { $lt: 5 } },
            { $inc: { resetAttempts: 1 } }
        );

        if (!user || !verifyOTP(otp, user.resetHash, user.resetExpires, false)) {
            return res.status(400).json({ success: false, message: "Invalid or expired code." });
        }

        await User.updateOne({ _id: user._id }, {
            password: await hashPassword(password),
            $unset: { resetHash: 1, resetExpires: 1, resetAttempts: 1 }
        });

        return res.json({ success: true, message: "Password changed. You can log in now." });
    } catch (error) {
        console.error("Reset password error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to reset the password." });
    }
});

module.exports = router;
