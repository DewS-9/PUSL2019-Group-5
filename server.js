
require("dotenv").config({ override: true });

const express = require("express");
const sql = require("mssql");
const bcrypt = require("bcryptjs");
const session = require("express-session");
const path = require("path");
const { connectDB } = require("./db");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session configuration

app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 60 * 60 * 1000
    }
}));

// Frontend folders

app.use("/css", express.static(path.join(__dirname, "css")));
app.use("/js", express.static(path.join(__dirname, "js")));
app.use("/images", express.static(path.join(__dirname, "images")));

// Frontend pages

const pages = [
    "dashboard.html",
    "register.html",
    "login.html",
    "profile.html",
    "skills.html",
    "services.html",
    "projects.html",
    "proposal.html",
    "my-proposals.html"
];

const publicPages = [
    "register.html",
    "login.html"
];

pages.forEach(page => {

    app.get("/" + page, (req, res) => {

        if (!publicPages.includes(page)) {

            if (!req.session.freelancerId) {
                return res.redirect("/login.html");
            }

            res.set("Cache-Control", "no-store");

        }

        res.sendFile(path.join(__dirname, page));

    });

});

// Helper functions

const validEmail = email =>
    typeof email === "string" &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

const nonempty = value =>
    typeof value === "string" && value.trim();

const duplicate = error =>
    error.number === 2601 || error.number === 2627;

const fail = (res, status, message) =>
    res.status(status).json({
        success: false,
        message
    });

const success = (res, message) =>
    res.json({ success: true, message });

const validId = id =>
    Number.isInteger(id) &&
    id > 0 &&
    id <= 2147483647;

// Authentication middleware

function requireLogin(req, res, next) {

    if (!req.session.freelancerId) {
        return fail(res, 401, "Please log in first.");
    }

    res.set("Cache-Control", "no-store");

    next();

}

// Backend test

app.get("/", (req, res) => {

    res.send("AI Freelance Backend is running!");

});

// Database test

app.get("/api/test-db", async (req, res) => {

    try {

        const pool = await connectDB();

        const result = await pool.request().query(
            "SELECT DB_NAME() AS DatabaseName"
        );

        res.json({
            success: true,
            message: "Database connected successfully!",
            database: result.recordset[0].DatabaseName
        });

    } catch (error) {

        console.error(error.message);
        fail(res, 500, "Database connection failed");

    }

});

// Freelancer Registration

app.post("/api/register", async (req, res) => {

    try {

        const {
            firstName, lastName, email,
            phone, country, jobTitle, password
        } = req.body;

        if (![firstName, lastName, email, password].every(nonempty)) {
            return fail(res, 400, "Please complete all required fields.");
        }

        if (!validEmail(email)) {
            return fail(res, 400, "Please enter a valid email address.");
        }

        if (password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72) {

            return fail(res, 400, "Invalid password length.");

        }

        const pool = await connectDB();

        const existing = await pool.request()
            .input("Email", sql.NVarChar, email.trim())
            .query(`
                SELECT FreelancerID
                FROM dbo.Freelancer
                WHERE Email = @Email
            `);

        if (existing.recordset.length) {
            return fail(res, 409, "This email is already registered.");
        }

        const passwordHash = await bcrypt.hash(password, 12);

        await pool.request()
            .input("FirstName", sql.NVarChar, firstName.trim())
            .input("LastName", sql.NVarChar, lastName.trim())
            .input("Email", sql.NVarChar, email.trim())
            .input("Phone", sql.NVarChar, phone || null)
            .input("Country", sql.NVarChar, country || null)
            .input("JobTitle", sql.NVarChar, jobTitle || null)
            .input("PasswordHash", sql.NVarChar, passwordHash)
            .query(`
                INSERT INTO dbo.Freelancer
                (
                    FirstName, LastName, Email,
                    Phone, Country, JobTitle, PasswordHash
                )
                VALUES
                (
                    @FirstName, @LastName, @Email,
                    @Phone, @Country, @JobTitle, @PasswordHash
                )
            `);

        res.status(201).json({
            success: true,
            message: "Account created successfully!"
        });

    } catch (error) {

        console.error("Registration error:", error.message);

        if (duplicate(error)) {
            return fail(res, 409, "This email is already registered.");
        }

        fail(res, 500, "Registration failed.");

    }

});

// Freelancer Login

app.post("/api/login", async (req, res) => {

    try {

        const { email, password } = req.body;

        if (!nonempty(email) ||
            typeof password !== "string" ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72) {

            return fail(res, 400, "Please enter valid login details.");

        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("Email", sql.NVarChar, email.trim())
            .query(`
                SELECT FreelancerID, FirstName, LastName,
                       Email, PasswordHash, FreelancerStatus
                FROM dbo.Freelancer
                WHERE Email = @Email
            `);

        const freelancer = result.recordset[0];

        if (!freelancer ||
            !freelancer.PasswordHash ||
            !(await bcrypt.compare(password, freelancer.PasswordHash))) {

            return fail(res, 401, "Invalid email or password.");

        }

        if (freelancer.FreelancerStatus !== "Active") {
            return fail(res, 403, "Your account is not active.");
        }

        req.session.regenerate(error => {

            if (error) {
                return fail(res, 500, "Unable to create session.");
            }

            req.session.freelancerId = freelancer.FreelancerID;
            req.session.firstName = freelancer.FirstName;

            req.session.save(error => {

                if (error) {
                    return fail(res, 500, "Unable to save session.");
                }

                success(res, "Login successful!");

            });

        });

    } catch (error) {

        console.error("Login error:", error.message);
        fail(res, 500, "Login failed.");

    }

});

// Freelancer Logout

app.post("/api/logout", (req, res) => {

    req.session.destroy(error => {

        if (error) {
            return fail(res, 500, "Logout failed.");
        }

        res.clearCookie("connect.sid", {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: false
        });

        success(res, "Logged out successfully!");

    });

});

// Get Freelancer Profile

app.get("/api/profile", requireLogin, async (req, res) => {

    try {

        const pool = await connectDB();

        const result = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .query(`
                SELECT FreelancerID, FirstName, LastName,
                       Email, Phone, Country, JobTitle,
                       PortfolioURL, HourlyRate, Availability
                FROM dbo.Freelancer
                WHERE FreelancerID = @FreelancerID
            `);

        if (!result.recordset.length) {
            return fail(res, 404, "Freelancer not found.");
        }

        res.json({
            success: true,
            profile: result.recordset[0]
        });

    } catch (error) {

        console.error("Profile error:", error.message);
        fail(res, 500, "Unable to load profile.");

    }

});

// Update Freelancer Profile

app.put("/api/profile", requireLogin, async (req, res) => {

    try {

        const {
            firstName, lastName, email,
            phone, country, jobTitle,
            portfolioUrl, hourlyRate, availability
        } = req.body;

        if (![firstName, lastName, email].every(nonempty)) {
            return fail(res, 400, "Please complete all required fields.");
        }

        if (!validEmail(email)) {
            return fail(res, 400, "Please enter a valid email address.");
        }

        if (![phone, country, jobTitle, portfolioUrl].every(
            v => typeof v === "string"
        )) {
            return fail(res, 400, "Invalid profile information.");
        }

        const rate = hourlyRate === "" || hourlyRate == null
            ? null
            : Number(hourlyRate);

        if (rate !== null &&
            (!Number.isFinite(rate) ||
            rate < 0 || rate > 99999999.99)) {

            return fail(res, 400, "Invalid hourly rate.");

        }

        if (!["Available", "Busy", "Unavailable"].includes(availability)) {
            return fail(res, 400, "Invalid availability.");
        }

        if (portfolioUrl.trim()) {

            try {

                if (!["http:", "https:"].includes(
                    new URL(portfolioUrl).protocol
                )) {
                    throw new Error("Invalid URL");
                }

            } catch {

                return fail(res, 400, "Please enter a valid portfolio URL.");

            }

        }

        const pool = await connectDB();

        const existing = await pool.request()
            .input("Email", sql.NVarChar, email.trim())
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .query(`
                SELECT FreelancerID
                FROM dbo.Freelancer
                WHERE Email = @Email
                AND FreelancerID <> @FreelancerID
            `);

        if (existing.recordset.length) {
            return fail(res, 409, "This email is already registered.");
        }

        const result = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .input("FirstName", sql.NVarChar, firstName.trim())
            .input("LastName", sql.NVarChar, lastName.trim())
            .input("Email", sql.NVarChar, email.trim())
            .input("Phone", sql.NVarChar, phone.trim() || null)
            .input("Country", sql.NVarChar, country.trim() || null)
            .input("JobTitle", sql.NVarChar, jobTitle.trim() || null)
            .input("PortfolioURL", sql.NVarChar, portfolioUrl.trim() || null)
            .input("HourlyRate", sql.Decimal(10, 2), rate)
            .input("Availability", sql.NVarChar, availability)
            .query(`
                UPDATE dbo.Freelancer
                SET FirstName = @FirstName,
                    LastName = @LastName,
                    Email = @Email,
                    Phone = @Phone,
                    Country = @Country,
                    JobTitle = @JobTitle,
                    PortfolioURL = @PortfolioURL,
                    HourlyRate = @HourlyRate,
                    Availability = @Availability
                WHERE FreelancerID = @FreelancerID
            `);

        if (!result.rowsAffected[0]) {
            return fail(res, 404, "Freelancer not found.");
        }

        req.session.firstName = firstName.trim();

        success(res, "Profile updated successfully!");

    } catch (error) {

        console.error("Profile update error:", error.message);

        if (duplicate(error)) {
            return fail(res, 409, "This email is already registered.");
        }

        fail(res, 500, "Profile update failed.");

    }

});

// Get AI Skills

app.get("/api/skills", requireLogin, async (req, res) => {

    try {

        const pool = await connectDB();

        const catalogue = await pool.request().query(`
            SELECT SkillID, SkillName
            FROM dbo.AI_Skill
            ORDER BY SkillName
        `);

        const mine = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .query(`
                SELECT fs.SkillID, s.SkillName,
                       fs.ProficiencyLevel, fs.YearsOfExperience
                FROM dbo.Freelancer_Skill fs
                INNER JOIN dbo.AI_Skill s
                    ON fs.SkillID = s.SkillID
                WHERE fs.FreelancerID = @FreelancerID
                ORDER BY s.SkillName
            `);

        res.json({
            success: true,
            catalogue: catalogue.recordset,
            skills: mine.recordset
        });

    } catch (error) {

        console.error("Skills error:", error.message);
        fail(res, 500, "Unable to load skills.");

    }

});

// Add or Update AI Skill

app.post("/api/skills", requireLogin, async (req, res) => {

    try {

        const { skillId, proficiency, experience } = req.body;

        const id = Number(skillId);
        const years = Number(experience);

        if (!validId(id) ||
            !["Beginner", "Intermediate", "Advanced", "Expert"].includes(proficiency) ||
            experience === "" || experience == null ||
            !Number.isFinite(years) ||
            years < 0 || years > 99) {

            return fail(res, 400, "Please enter valid skill information.");

        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .input("SkillID", sql.Int, id)
            .input("Proficiency", sql.NVarChar, proficiency)
            .input("Experience", sql.Decimal(10, 2), years)
            .query(`
                SET XACT_ABORT ON;
                BEGIN TRANSACTION;

                IF NOT EXISTS (
                    SELECT 1 FROM dbo.AI_Skill
                    WHERE SkillID = @SkillID
                )
                BEGIN
                    ROLLBACK TRANSACTION;
                    SELECT 0 AS Saved;
                END
                ELSE
                BEGIN
                    UPDATE dbo.Freelancer_Skill
                    WITH (UPDLOCK, SERIALIZABLE)
                    SET ProficiencyLevel = @Proficiency,
                        YearsOfExperience = @Experience
                    WHERE FreelancerID = @FreelancerID
                    AND SkillID = @SkillID;

                    IF @@ROWCOUNT = 0
                        INSERT INTO dbo.Freelancer_Skill
                        (
                            FreelancerID, SkillID,
                            ProficiencyLevel, YearsOfExperience
                        )
                        VALUES
                        (
                            @FreelancerID, @SkillID,
                            @Proficiency, @Experience
                        );

                    COMMIT TRANSACTION;
                    SELECT 1 AS Saved;
                END
            `);

        if (!result.recordset[0].Saved) {
            return fail(res, 404, "Skill not found.");
        }

        success(res, "Skill saved successfully!");

    } catch (error) {

        console.error("Skill save error:", error.message);

        if (error.number === 547) {
            return fail(res, 400, "Skill information conflicts with a database constraint.");
        }

        fail(res, 500, "Unable to save skill.");

    }

});

// Remove AI Skill

app.delete("/api/skills/:skillId", requireLogin, async (req, res) => {

    try {

        const id = Number(req.params.skillId);

        if (!validId(id)) {
            return fail(res, 400, "Invalid skill ID.");
        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .input("SkillID", sql.Int, id)
            .query(`
                DELETE FROM dbo.Freelancer_Skill
                WHERE FreelancerID = @FreelancerID
                AND SkillID = @SkillID
            `);

        if (!result.rowsAffected[0]) {
            return fail(res, 404, "Skill not found.");
        }

        success(res, "Skill removed successfully!");

    } catch (error) {

        console.error("Skill removal error:", error.message);
        fail(res, 500, "Unable to remove skill.");

    }

});

// Get AI Services

app.get("/api/services", requireLogin, async (req, res) => {

    try {

        const pool = await connectDB();

        const catalogue = await pool.request().query(`
            SELECT ServiceID, ServiceName, StandardRate
            FROM dbo.AI_Service
            ORDER BY ServiceName
        `);

        const mine = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .query(`
                SELECT
                    fs.ServiceID,
                    s.ServiceName,
                    fs.CustomRate,
                    fs.DeliveryDays

                FROM dbo.Freelancer_Service fs

                INNER JOIN dbo.AI_Service s
                    ON fs.ServiceID = s.ServiceID

                WHERE fs.FreelancerID = @FreelancerID

                ORDER BY s.ServiceName
            `);

        res.json({
            success: true,
            catalogue: catalogue.recordset,
            services: mine.recordset
        });

    } catch (error) {

        console.error("Services error:", error.message);
        fail(res, 500, "Unable to load services.");

    }

});

// Add or Update AI Service

app.post("/api/services", requireLogin, async (req, res) => {

    try {

        const { serviceId, customRate, deliveryDays } = req.body;

        const id = Number(serviceId);
        const rate = Number(customRate);
        const days = Number(deliveryDays);

        if (!validId(id) ||
            customRate === "" ||
            customRate == null ||
            !Number.isFinite(rate) ||
            rate < 0 ||
            rate > 99999999.99 ||
            !validId(days)) {

            return fail(res, 400, "Please enter valid service information.");

        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .input("ServiceID", sql.Int, id)
            .input("CustomRate", sql.Decimal(10, 2), rate)
            .input("DeliveryDays", sql.Int, days)
            .query(`
                SET XACT_ABORT ON;

                BEGIN TRANSACTION;

                IF NOT EXISTS (
                    SELECT 1
                    FROM dbo.AI_Service
                    WHERE ServiceID = @ServiceID
                )
                BEGIN

                    ROLLBACK TRANSACTION;

                    SELECT 0 AS Saved;

                END
                ELSE
                BEGIN

                    UPDATE dbo.Freelancer_Service
                    WITH (UPDLOCK, SERIALIZABLE)

                    SET CustomRate = @CustomRate,
                        DeliveryDays = @DeliveryDays

                    WHERE FreelancerID = @FreelancerID
                    AND ServiceID = @ServiceID;

                    IF @@ROWCOUNT = 0

                        INSERT INTO dbo.Freelancer_Service
                        (
                            FreelancerID,
                            ServiceID,
                            CustomRate,
                            DeliveryDays
                        )
                        VALUES
                        (
                            @FreelancerID,
                            @ServiceID,
                            @CustomRate,
                            @DeliveryDays
                        );

                    COMMIT TRANSACTION;

                    SELECT 1 AS Saved;

                END
            `);

        if (!result.recordset[0].Saved) {
            return fail(res, 404, "Service not found.");
        }

        success(res, "Service saved successfully!");

    } catch (error) {

        console.error("Service save error:", error.message);

        if (error.number === 547) {
            return fail(res, 400, "Service information conflicts with a database constraint.");
        }

        fail(res, 500, "Unable to save service.");

    }

});

// Remove AI Service

app.delete("/api/services/:serviceId", requireLogin, async (req, res) => {

    try {

        const id = Number(req.params.serviceId);

        if (!validId(id)) {
            return fail(res, 400, "Invalid service ID.");
        }

        const pool = await connectDB();

        const result = await pool.request()
            .input("FreelancerID", sql.Int, req.session.freelancerId)
            .input("ServiceID", sql.Int, id)
            .query(`
                DELETE FROM dbo.Freelancer_Service
                WHERE FreelancerID = @FreelancerID
                AND ServiceID = @ServiceID
            `);

        if (!result.rowsAffected[0]) {
            return fail(res, 404, "Service not found.");
        }

        success(res, "Service removed successfully!");

    } catch (error) {

        console.error("Service removal error:", error.message);
        fail(res, 500, "Unable to remove service.");

    }

});

// Start backend server

app.listen(PORT, "127.0.0.1", () => {

    console.log(`Server running at http://localhost:${PORT}`);

});
require("./projects-api")(app, sql, connectDB, requireLogin);

require("./proposals-api")(app, sql, connectDB, requireLogin);

require("./my-proposals-api")(app, sql, connectDB, requireLogin);

require("./dashboard-api")(app, sql, connectDB, requireLogin);