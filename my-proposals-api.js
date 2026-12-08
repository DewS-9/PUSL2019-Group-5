
module.exports = function (app, sql, connectDB, requireLogin) {

    // Retrieve proposals belonging to the logged-in freelancer

    app.get("/api/my-proposals", requireLogin, async (req, res) => {

        try {

            const pool = await connectDB();

            const result = await pool.request()

                .input(
                    "FreelancerID",
                    sql.Int,
                    req.session.freelancerId
                )

                .query(`
                    SELECT
                        pr.ProposalID,
                        pr.ProjectID,
                        p.Title AS ProjectTitle,
                        pr.BidAmount,
                        pr.EstimatedDays,
                        pr.SubmittedDate,
                        pr.ProposalStatus

                    FROM dbo.Proposal pr

                    INNER JOIN dbo.Project p
                        ON pr.ProjectID = p.ProjectID

                    WHERE pr.FreelancerID = @FreelancerID

                    ORDER BY
                        pr.SubmittedDate DESC,
                        pr.ProposalID DESC
                `);

            const proposals = result.recordset;

            // Calculate proposal statistics

            const statistics = {

                total: proposals.length,

                pending: proposals.filter(
                    p => p.ProposalStatus === "Pending"
                ).length,

                accepted: proposals.filter(
                    p => p.ProposalStatus === "Accepted"
                ).length,

                rejected: proposals.filter(
                    p => p.ProposalStatus === "Rejected"
                ).length

            };

            res.json({

                success: true,

                proposals,

                statistics

            });

        } catch (error) {

            console.error(
                "My proposals error:",
                error.message
            );

            res.status(500).json({

                success: false,

                message: "Unable to load proposals."

            });

        }

    });

};
