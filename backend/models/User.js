const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        fullName: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },

        mobile: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        password: {
            type: String,
            required: true
        },

        role: {
            type: String,
            enum: ["citizen", "officer", "admin", "super_admin"],
            default: "citizen"
        },

        address: {
            type: String,
            required: true,
            trim: true
        },

        locality: {
            type: String,
            required: true,
            trim: true
        },

        preferredLanguage: {
            type: String,
            enum: ["English", "Kannada"],
            required: true
        },

        // Password reset code (see routes/passwordRoutes.js)
        resetHash: String,
        resetExpires: Date,
        resetAttempts: Number,
        resetSentAt: Date,

        isEmailVerified: {
            type: Boolean,
            default: false
        },

        isMobileVerified: {
            type: Boolean,
            default: false
        },

        isActive: {
            type: Boolean,
            default: true
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);