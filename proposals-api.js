
module.exports = function (app, sql, connectDB, requireLogin) {

    // Retrieve selected project information

    app.get("/api/projects/:projectId", requireLogin, async (req, res) => {

        try {

            const projectId = Number(req.params.projectId);

            if (!Number.isInteger(projectId) ||
                projectId < 1 ||
                projectId > 2147483647) {

                return res.status(400).json({
                    success: false,
                    message: "Invalid project ID."
                });

            }

            const pool = await connectDB();

            const result = await pool.request()
                .input("ProjectID", sql.Int, projectId)
                .input("FreelancerID", sql.Int, req.session.freelancerId)
                .query(`
                    SELECT
                        p.ProjectID,
                        p.Title,
                        p.Description,
                        p.Budget,
                        p.Deadline,
                        p.ProjectStatus,

                        CASE WHEN EXISTS (
                            SELECT 1
                            FROM dbo.Proposal pr
                            WHERE pr.ProjectID = p.ProjectID
                            AND pr.FreelancerID = @FreelancerID
                        )
                        THEN 1 ELSE 0
                        END AS AlreadyApplied

                    FROM dbo.Project p

                    WHERE p.ProjectID = @ProjectID
                    AND p.ProjectStatus = 'Open'
                    AND p.Deadline >= CAST(GETDATE() AS DATE)
                `);

            if (!result.recordset.length) {

                return res.status(404).json({
                    success: false,
                    message: "Project is unavailable or closed."
                });

            }

            res.json({
                success: true,
                project: result.recordset[0]
            });

        } catch (error) {

            console.error("Project details error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to load project information."
            });

        }

    });


    // Submit Freelancer Proposal

    app.post("/api/proposals", requireLogin, async (req, res) => {

        try {

            const {
                projectId,
                bidAmount,
                estimatedDays,
                coverLetter
            } = req.body;

            const id = Number(projectId);
            const bid = Number(bidAmount);
            const days = Number(estimatedDays);

            if (!Number.isInteger(id) ||
                id < 1 ||
                id > 2147483647) {

                return res.status(400).json({
                    success: false,
                    message: "Please select a valid project."
                });

            }

            if (!Number.isFinite(bid) ||
                bid < 0.01 ||
                bid > 999999999999.99) {

                return res.status(400).json({
                    success: false,
                    message: "Please enter a valid bid amount."
                });

            }

            if (!Number.isInteger(days) ||
                days < 1 ||
                days > 2147483647) {

                return res.status(400).json({
                    success: false,
                    message: "Delivery days must be a positive whole number."
                });

            }

            if (typeof coverLetter !== "string" ||
                coverLetter.trim().length < 20) {

                return res.status(400).json({
                    success: false,
                    message: "Cover letter must contain at least 20 characters."
                });

            }

            const pool = await connectDB();

            const result = await pool.request()

                .input("FreelancerID", sql.Int, req.session.freelancerId)

                .input("ProjectID", sql.Int, id)

                .input("CoverLetter", sql.NVarChar(sql.MAX), coverLetter.trim())

                .input("BidAmount", sql.Decimal(14, 2), bid)

                .input("EstimatedDays", sql.Int, days)

                .query(`
                    SET XACT_ABORT ON;

                    BEGIN TRY

                        BEGIN TRANSACTION;

                        IF NOT EXISTS (
                            SELECT 1
                            FROM dbo.Project WITH (UPDLOCK, HOLDLOCK)
                            WHERE ProjectID = @ProjectID
                            AND ProjectStatus = 'Open'
                            AND Deadline >= CAST(GETDATE() AS DATE)
                        )

                        BEGIN

                            ROLLBACK TRANSACTION;
                            SELECT 0 AS Saved;

                        END

                        ELSE IF EXISTS (
                            SELECT 1
                            FROM dbo.Proposal
                            WHERE FreelancerID = @FreelancerID
                            AND ProjectID = @ProjectID
                        )

                        BEGIN

                            ROLLBACK TRANSACTION;
                            SELECT 2 AS Saved;

                        END

                        ELSE

                        BEGIN

                            INSERT INTO dbo.Proposal
                            (
                                FreelancerID,
                                ProjectID,
                                CoverLetter,
                                BidAmount,
                                EstimatedDays,
                                ProposalStatus
                            )
                            VALUES
                            (
                                @FreelancerID,
                                @ProjectID,
                                @CoverLetter,
                                @BidAmount,
                                @EstimatedDays,
                                'Pending'
                            );

                            UPDATE dbo.Project

                            SET ProposalCount = (
                                SELECT COUNT(*)
                                FROM dbo.Proposal
                                WHERE ProjectID = @ProjectID
                            )

                            WHERE ProjectID = @ProjectID;

                            COMMIT TRANSACTION;

                            SELECT 1 AS Saved;

                        END

                    END TRY

                    BEGIN CATCH

                        IF @@TRANCOUNT > 0
                            ROLLBACK TRANSACTION;

                        THROW;

                    END CATCH;
                `);

            const saved = result.recordset[0].Saved;

            if (saved === 0) {

                return res.status(404).json({
                    success: false,
                    message: "This project is no longer available."
                });

            }

            if (saved === 2) {

                return res.status(409).json({
                    success: false,
                    message: "You have already applied for this project."
                });

            }

            res.status(201).json({
                success: true,
                message: "Proposal submitted successfully!"
            });

        } catch (error) {

            console.error("Proposal submission error:", error.message);

            if (error.number === 2601 ||
                error.number === 2627) {

                return res.status(409).json({
                    success: false,
                    message: "You have already applied for this project."
                });

            }

            res.status(500).json({
                success: false,
                message: "Unable to submit proposal."
            });

        }

    });

};
