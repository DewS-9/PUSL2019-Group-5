
module.exports = function (app, sql, connectDB, requireLogin) {

    // Load available projects and search filters

    app.get("/api/projects", requireLogin, async (req, res) => {

        try {

            const keyword = String(req.query.keyword || "").trim();
            const skill = String(req.query.skill || "");
            const minBudget = String(req.query.minBudget || "");
            const maxBudget = String(req.query.maxBudget || "");

            const skillId = skill === "" ? null : Number(skill);
            const minimum = minBudget === "" ? null : Number(minBudget);
            const maximum = maxBudget === "" ? null : Number(maxBudget);

            if (
                (minimum !== null &&
                    (!Number.isFinite(minimum) || minimum < 0)) ||

                (maximum !== null &&
                    (!Number.isFinite(maximum) || maximum < 0)) ||

                (minimum !== null && maximum !== null &&
                    minimum > maximum) ||

                (skillId !== null &&
                    (!Number.isInteger(skillId) ||
                    skillId < 1 || skillId > 2147483647))
            ) {

                return res.status(400).json({
                    success: false,
                    message: "Invalid search filters."
                });

            }

            const pool = await connectDB();

            const catalogue = await pool.request().query(`
                SELECT SkillID, SkillName
                FROM dbo.AI_Skill
                ORDER BY SkillName
            `);

            const result = await pool.request()

                .input("Keyword", sql.NVarChar, keyword)
                .input("SkillID", sql.Int, skillId)
                .input("MinBudget", sql.Decimal(18, 2), minimum)
                .input("MaxBudget", sql.Decimal(18, 2), maximum)

                .query(`
                    SELECT
                        p.ProjectID,
                        p.Title,
                        p.Description,
                        p.Budget,
                        p.Deadline,
                        p.ProjectStatus,
                        p.ProposalCount,

                        (
                            SELECT STRING_AGG(s.SkillName, ', ')
                            FROM dbo.Project_Skill ps
                            INNER JOIN dbo.AI_Skill s
                                ON ps.SkillID = s.SkillID
                            WHERE ps.ProjectID = p.ProjectID
                        ) AS RequiredSkills

                    FROM dbo.Project p

                    WHERE p.ProjectStatus = 'Open'

                    AND p.Deadline >= CAST(GETDATE() AS DATE)

                    AND (
                        @Keyword = ''
                        OR p.Title LIKE '%' + @Keyword + '%'
                        OR p.Description LIKE '%' + @Keyword + '%'
                    )

                    AND (
                        @MinBudget IS NULL
                        OR p.Budget >= @MinBudget
                    )

                    AND (
                        @MaxBudget IS NULL
                        OR p.Budget <= @MaxBudget
                    )

                    AND (
                        @SkillID IS NULL
                        OR EXISTS (
                            SELECT 1
                            FROM dbo.Project_Skill ps
                            WHERE ps.ProjectID = p.ProjectID
                            AND ps.SkillID = @SkillID
                        )
                    )

                    ORDER BY p.PostedDate DESC, p.ProjectID DESC
                `);

            res.json({
                success: true,
                catalogue: catalogue.recordset,
                projects: result.recordset
            });

        } catch (error) {

            console.error("Project loading error:", error.message);

            res.status(500).json({
                success: false,
                message: "Unable to load projects."
            });

        }

    });

};
