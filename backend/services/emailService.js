/* global require, process, module */
const nodemailer = require("nodemailer");

// Set BREVO_API_KEY to send over HTTPS (needed on Render's free plan, which
// blocks SMTP ports). Otherwise Gmail SMTP is used with SMTP_USER/SMTP_PASS.
const getTransporter = () => {
    const { SMTP_USER, SMTP_PASS } = process.env;

    if (!SMTP_USER || !SMTP_PASS) {
        throw new Error(
            "SMTP configuration missing. Please configure SMTP_USER and SMTP_PASS."
        );
    }

    return nodemailer.createTransport({
        service: "gmail",
        auth: { user: SMTP_USER, pass: SMTP_PASS },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 20000
    });
};

const sendWithBrevo = async (to, subject, text, html) => {
    const sender = process.env.EMAIL_FROM || process.env.SMTP_USER;

    if (!sender) {
        throw new Error("EMAIL_FROM is required when BREVO_API_KEY is set.");
    }

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
            "api-key": process.env.BREVO_API_KEY,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            sender: { name: "NammaCivic", email: sender },
            to: [{ email: to }],
            subject,
            textContent: text,
            htmlContent: html
        }),
        signal: AbortSignal.timeout(15000)
    });

    if (!response.ok) {
        throw new Error(`Brevo rejected the email (HTTP ${response.status}).`);
    }

    return response.json();
};

const sendEmailOTP = async (recipientEmail, otp) => {
    if (typeof recipientEmail !== "string" || !recipientEmail.trim()) {
        throw new Error("A valid recipient email is required.");
    }

    if (!/^\d{6}$/.test(String(otp))) {
        throw new Error("A valid 6-digit OTP is required.");
    }

    const to = recipientEmail.trim();
    const subject = "Your NammaCivic Email Verification OTP";
    const text = `Thank you for registering with NammaCivic.

Your email verification OTP is: ${otp}

This OTP is valid for 5 minutes. Please do not share it with anyone.

NammaCivic Team`;
    const html = `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: auto; padding: 24px; color: #1f2937;">
            <h2 style="color: #2563eb;">NammaCivic</h2>
            <p>Your email verification OTP is:</p>
            <div style="font-size: 30px; font-weight: bold; letter-spacing: 8px; padding: 16px; background: #eff6ff; text-align: center;">${otp}</div>
            <p>This OTP is valid for <strong>5 minutes</strong>. Please do not share it with anyone.</p>
        </div>`;

    try {
        if (process.env.BREVO_API_KEY) {
            return await sendWithBrevo(to, subject, text, html);
        }

        return await getTransporter().sendMail({
            from: { name: "NammaCivic", address: process.env.SMTP_USER },
            to,
            subject,
            text,
            html
        });
    } catch (error) {
        console.error("Email OTP sending failed:", error.message);
        throw new Error(`Unable to send email OTP: ${error.message}`, { cause: error });
    }
};

const verifyEmailConnection = async () => {
    await getTransporter().verify();
    return true;
};

module.exports = {
    sendEmailOTP,
    verifyEmailConnection
};
