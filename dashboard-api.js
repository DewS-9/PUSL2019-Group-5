
module.exports = function (app, sql, connectDB, requireLogin) {

    // Freelancer Dashboard API

    app.get("/api/dashboard", requireLogin, async (req, res) => {

        try {

            const pool = await connectDB();

            // Get freelancer information

            const freelancer = await pool.request()

                .input(
                    "FreelancerID",
                    sql.Int,
                    req.session.freelancerId
                )

                .query(`
                    SELECT FirstName, LastName
                    FROM dbo.Freelancer
                    WHERE FreelancerID = @FreelancerID
                `);

            if (!freelancer.recordset.length) {

                return res.status(404).json({
                    success: false,
                    message: "Freelancer not found."
                });

            }

            // Get dashboard statistics

            const statistics = await pool.request()

                .input(
                    "FreelancerID",
                    sql.Int,
                    req.session.freelancerId
                )

                .query(`
                    SELECT

                        (
                            SELECT COUNT(*)
                            FROM dbo.Project
                            WHERE ProjectStatus = 'Open'
                            AND Deadline >= CAST(GETDATE() AS DATE)
                        ) AS AvailableProjects,

                        (
                            SELECT COUNT(*)
                            FROM dbo.Proposal
                            WHERE FreelancerID = @FreelancerID
                        ) AS TotalProposals,

                        (
                            SELECT COUNT(*)
                            FROM dbo.Proposal
                            WHERE FreelancerID = @FreelancerID
                            AND ProposalStatus = 'Accepted'
                        ) AS AcceptedProposals
                `);

            // Get recent available projects

            const projects = await pool.request()

                .query(`
                    SELECT TOP 3
                        ProjectID,
                        Title,
                        Description,
                        Budget,
                        Deadline,
                        ProjectStatus

                    FROM dbo.Project

                    WHERE ProjectStatus = 'Open'

                    AND Deadline >= CAST(GETDATE() AS DATE)

                    ORDER BY PostedDate DESC, ProjectID DESC
                `);

            res.json({

                success: true,

                freelancer: freelancer.recordset[0],

                statistics: statistics.recordset[0],

                projects: projects.recordset

            });

        } catch (error) {

            console.error(
                "Dashboard error:",
                error.message
            );

            res.status(500).json({

                success: false,

                message: "Unable to load dashboard."

            });

        }

    });

};
