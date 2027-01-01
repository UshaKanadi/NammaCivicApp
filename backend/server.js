
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const citizenAuthRoutes = require("./routes/citizenAuthRoutes");
const citizenLoginRoutes = require("./routes/citizenLoginRoutes");
const citizenProfileRoutes = require("./routes/citizenProfileRoutes");
const departmentRoutes = require("./routes/departmentRoutes");
const localityRoutes = require("./routes/localityRoutes");
const complaintRoutes = require("./routes/complaintRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const startSLAScheduler = require("./services/slaScheduler");
const dashboardRoutes = require("./routes/dashboardRoutes");
const reportRoutes = require("./routes/reportRoutes");
const uploadRoutes = require("./routes/uploadRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/citizen-auth", citizenAuthRoutes);
app.use("/api/citizen-auth", citizenLoginRoutes);
app.use("/api/citizen", citizenProfileRoutes);
app.use("/api/departments", departmentRoutes);
app.use("/api/localities", localityRoutes);
app.use("/api/complaints", complaintRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/uploads", uploadRoutes);
app.use("/api/password", require("./routes/passwordRoutes"));

// Home route
app.get("/", (req, res) => {
    res.send("Welcome to NammaCivic API!");
});

// Server starts only after database connection
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    await connectDB();

    // Start automatic SLA monitoring
    startSLAScheduler();

    app.listen(PORT, () => {
        console.log(`NammaCivic server running on port ${PORT}`);
    });
};

startServer();
