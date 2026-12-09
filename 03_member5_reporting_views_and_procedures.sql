/*
PUSL2019 - AI Projects and Services Freelancing Platform
MEMBER 5 - REPORTING VIEWS AND STORED PROCEDURES (Section 3)
Database: AI_Freelancing_Platform
SQL Server / T-SQL

RUN ORDER
  1. IMR.sql                          (tables, constraints, subtype triggers)
  2. Member4_Final_Integrated.sql     (triggers + UDFs used by this script)
  3. Sample data (INSERT script)      (needed to see meaningful output)
  4. This script

DEPENDENCIES
  Uses dbo.fn_M4_GetFreelancerAverageRating and dbo.fn_M4_CalculateNetPayment
  from Member 4's script.

MEMBER 5 OBJECTS
Views:
  1. vw_M5_FreelancerProjectSummary
  2. vw_M5_ClientProjectSummary
  3. vw_M5_ProjectPaymentSummary
  4. vw_M5_AIServiceCategoryReport
Stored procedures:
  1. usp_M5_FindFreelancersForProject
  2. usp_M5_GetProjectReport
  3. usp_M5_GetRevenueReport

Status values assumed (same as Member 4's script):
  Project:    Open, Assigned, In Progress, Completed
  Proposal:   Pending, Accepted, Rejected, Withdrawn
  Assignment: Active, In Progress, Completed, Cancelled
  Payment:    Pending, Completed, Failed, Refunded
  Only Payment.PaymentStatus = 'Completed' counts as money actually paid.
*/

USE AI_Freelancing_Platform;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO


/* =========================================================
   VIEW 1: FREELANCER PROJECT SUMMARY
   One row per freelancer: proposals, assignments, earnings
   and average client rating.
   Aggregates are computed in separate derived tables so that
   joining several one-to-many tables does not double count.
   ========================================================= */
CREATE OR ALTER VIEW dbo.vw_M5_FreelancerProjectSummary
AS
SELECT
    f.FreelancerID,
    CONCAT(f.FirstName, N' ', f.LastName)        AS FreelancerName,
    f.Email,
    f.Country,
    f.FreelancerStatus,
    COALESCE(pp.TotalProposals, 0)               AS TotalProposals,
    COALESCE(pp.AcceptedProposals, 0)            AS AcceptedProposals,
    COALESCE(asg.TotalAssignments, 0)            AS TotalAssignments,
    COALESCE(asg.CompletedAssignments, 0)        AS CompletedAssignments,
    COALESCE(earn.GrossEarned, 0)                AS GrossEarned,
    COALESCE(earn.PlatformFees, 0)               AS PlatformFees,
    COALESCE(earn.NetEarned, 0)                  AS NetEarned,
    dbo.fn_M4_GetFreelancerAverageRating(f.FreelancerID) AS AverageClientRating
FROM dbo.Freelancer AS f
LEFT JOIN
(
    SELECT
        p.FreelancerID,
        COUNT(*) AS TotalProposals,
        SUM(CASE WHEN p.ProposalStatus = N'Accepted' THEN 1 ELSE 0 END) AS AcceptedProposals
    FROM dbo.Proposal AS p
    GROUP BY p.FreelancerID
) AS pp
    ON pp.FreelancerID = f.FreelancerID
LEFT JOIN
(
    SELECT
        p.FreelancerID,
        COUNT(a.AssignmentID) AS TotalAssignments,
        SUM(CASE WHEN a.AssignmentStatus = N'Completed' THEN 1 ELSE 0 END) AS CompletedAssignments
    FROM dbo.Assignment AS a
    INNER JOIN dbo.Proposal AS p
        ON p.ProposalID = a.ProposalID
    GROUP BY p.FreelancerID
) AS asg
    ON asg.FreelancerID = f.FreelancerID
LEFT JOIN
(
    SELECT
        p.FreelancerID,
        SUM(pay.Amount)       AS GrossEarned,
        SUM(pay.PlatformFee)  AS PlatformFees,
        SUM(COALESCE(dbo.fn_M4_CalculateNetPayment(pay.Amount, pay.PlatformFee), 0)) AS NetEarned
    FROM dbo.Payment AS pay
    INNER JOIN dbo.Assignment AS a
        ON a.AssignmentID = pay.AssignmentID
    INNER JOIN dbo.Proposal AS p
        ON p.ProposalID = a.ProposalID
    WHERE pay.PaymentStatus = N'Completed'
    GROUP BY p.FreelancerID
) AS earn
    ON earn.FreelancerID = f.FreelancerID;
GO


/* =========================================================
   VIEW 2: CLIENT PROJECT SUMMARY
   One row per client (individual or organization): projects
   by status, total budget and total paid.
   ========================================================= */
CREATE OR ALTER VIEW dbo.vw_M5_ClientProjectSummary
AS
SELECT
    c.ClientID,
    c.ClientType,
    c.Email,
    c.Country,
    c.ClientStatus,
    oc.ContactPerson,
    oc.Industry,
    ic.Occupation,
    COALESCE(prj.TotalProjects, 0)       AS TotalProjects,
    COALESCE(prj.OpenProjects, 0)        AS OpenProjects,
    COALESCE(prj.ActiveProjects, 0)      AS ActiveProjects,
    COALESCE(prj.CompletedProjects, 0)   AS CompletedProjects,
    COALESCE(prj.TotalBudget, 0)         AS TotalBudget,
    COALESCE(paid.TotalPaid, 0)          AS TotalPaid
FROM dbo.Client AS c
LEFT JOIN dbo.Organization_Client AS oc
    ON oc.ClientID = c.ClientID
LEFT JOIN dbo.Individual_Client AS ic
    ON ic.ClientID = c.ClientID
LEFT JOIN
(
    SELECT
        pr.ClientID,
        COUNT(*) AS TotalProjects,
        SUM(CASE WHEN pr.ProjectStatus = N'Open' THEN 1 ELSE 0 END) AS OpenProjects,
        SUM(CASE WHEN pr.ProjectStatus IN (N'Assigned', N'In Progress') THEN 1 ELSE 0 END) AS ActiveProjects,
        SUM(CASE WHEN pr.ProjectStatus = N'Completed' THEN 1 ELSE 0 END) AS CompletedProjects,
        SUM(COALESCE(pr.Budget, 0)) AS TotalBudget
    FROM dbo.Project AS pr
    GROUP BY pr.ClientID
) AS prj
    ON prj.ClientID = c.ClientID
LEFT JOIN
(
    SELECT
        pr.ClientID,
        SUM(pay.Amount) AS TotalPaid
    FROM dbo.Payment AS pay
    INNER JOIN dbo.Assignment AS a
        ON a.AssignmentID = pay.AssignmentID
    INNER JOIN dbo.Proposal AS p
        ON p.ProposalID = a.ProposalID
    INNER JOIN dbo.Project AS pr
        ON pr.ProjectID = p.ProjectID
    WHERE pay.PaymentStatus = N'Completed'
    GROUP BY pr.ClientID
) AS paid
    ON paid.ClientID = c.ClientID;
GO


/* =========================================================
   VIEW 3: PROJECT PAYMENT SUMMARY
   One row per assignment: agreed amount, completed and pending
   payments, platform fees and the amount still outstanding.
   ========================================================= */
CREATE OR ALTER VIEW dbo.vw_M5_ProjectPaymentSummary
AS
SELECT
    a.AssignmentID,
    pr.ProjectID,
    pr.Title                                  AS ProjectTitle,
    pr.ProjectStatus,
    a.AssignmentStatus,
    c.ClientID,
    c.Email                                   AS ClientEmail,
    f.FreelancerID,
    CONCAT(f.FirstName, N' ', f.LastName)     AS FreelancerName,
    p.BidAmount                               AS AgreedAmount,
    COALESCE(pay.CompletedPaid, 0)            AS CompletedPayments,
    COALESCE(pay.PendingAmount, 0)            AS PendingPayments,
    COALESCE(pay.PlatformFees, 0)             AS PlatformFees,
    COALESCE(pay.NetToFreelancer, 0)          AS NetToFreelancer,
    p.BidAmount - COALESCE(pay.CompletedPaid, 0) AS OutstandingAmount,
    CASE
        WHEN COALESCE(pay.CompletedPaid, 0) >= p.BidAmount THEN N'Fully Paid'
        WHEN COALESCE(pay.CompletedPaid, 0) > 0            THEN N'Partially Paid'
        ELSE N'Unpaid'
    END                                       AS PaymentProgress
FROM dbo.Assignment AS a
INNER JOIN dbo.Proposal AS p
    ON p.ProposalID = a.ProposalID
INNER JOIN dbo.Project AS pr
    ON pr.ProjectID = p.ProjectID
INNER JOIN dbo.Client AS c
    ON c.ClientID = pr.ClientID
INNER JOIN dbo.Freelancer AS f
    ON f.FreelancerID = p.FreelancerID
LEFT JOIN
(
    SELECT
        py.AssignmentID,
        SUM(CASE WHEN py.PaymentStatus = N'Completed' THEN py.Amount ELSE 0 END)      AS CompletedPaid,
        SUM(CASE WHEN py.PaymentStatus = N'Pending'   THEN py.Amount ELSE 0 END)      AS PendingAmount,
        SUM(CASE WHEN py.PaymentStatus = N'Completed' THEN py.PlatformFee ELSE 0 END) AS PlatformFees,
        SUM(CASE WHEN py.PaymentStatus = N'Completed'
                 THEN COALESCE(dbo.fn_M4_CalculateNetPayment(py.Amount, py.PlatformFee), 0)
                 ELSE 0 END)                                                          AS NetToFreelancer
    FROM dbo.Payment AS py
    GROUP BY py.AssignmentID
) AS pay
    ON pay.AssignmentID = a.AssignmentID;
GO


/* =========================================================
   VIEW 4: AI SERVICE / CATEGORY REPORT
   One row per AI category: number of skills and services,
   freelancers offering its services, projects needing its
   skills and the average standard service rate.
   ========================================================= */
CREATE OR ALTER VIEW dbo.vw_M5_AIServiceCategoryReport
AS
SELECT
    cat.CategoryID,
    cat.CategoryName,
    COALESCE(sk.SkillCount, 0)              AS SkillCount,
    COALESCE(sv.ServiceCount, 0)            AS ServiceCount,
    sv.AverageStandardRate,
    COALESCE(off.FreelancersOffering, 0)    AS FreelancersOffering,
    COALESCE(req.ProjectsRequiring, 0)      AS ProjectsRequiring
FROM dbo.AI_Category AS cat
LEFT JOIN
(
    SELECT CategoryID, COUNT(*) AS SkillCount
    FROM dbo.AI_Skill
    GROUP BY CategoryID
) AS sk
    ON sk.CategoryID = cat.CategoryID
LEFT JOIN
(
    SELECT
        CategoryID,
        COUNT(*) AS ServiceCount,
        CONVERT(DECIMAL(12,2), AVG(StandardRate)) AS AverageStandardRate
    FROM dbo.AI_Service
    GROUP BY CategoryID
) AS sv
    ON sv.CategoryID = cat.CategoryID
LEFT JOIN
(
    SELECT
        s.CategoryID,
        COUNT(DISTINCT fs.FreelancerID) AS FreelancersOffering
    FROM dbo.Freelancer_Service AS fs
    INNER JOIN dbo.AI_Service AS s
        ON s.ServiceID = fs.ServiceID
    GROUP BY s.CategoryID
) AS off
    ON off.CategoryID = cat.CategoryID
LEFT JOIN
(
    SELECT
        k.CategoryID,
        COUNT(DISTINCT ps.ProjectID) AS ProjectsRequiring
    FROM dbo.Project_Skill AS ps
    INNER JOIN dbo.AI_Skill AS k
        ON k.SkillID = ps.SkillID
    GROUP BY k.CategoryID
) AS req
    ON req.CategoryID = cat.CategoryID;
GO


/* =========================================================
   STORED PROCEDURE 1: FIND FREELANCERS FOR A PROJECT
   Retrieves freelancers who have at least one of the skills
   the project requires, ranked by how many required skills
   they match (mandatory skills first), then by rating.
   ========================================================= */
CREATE OR ALTER PROCEDURE dbo.usp_M5_FindFreelancersForProject
    @ProjectID  INT,
    @OnlyActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        IF @ProjectID IS NULL
            THROW 52000, 'ProjectID is required.', 1;

        IF NOT EXISTS (SELECT 1 FROM dbo.Project WHERE ProjectID = @ProjectID)
            THROW 52001, 'Project not found.', 1;

        IF NOT EXISTS (SELECT 1 FROM dbo.Project_Skill WHERE ProjectID = @ProjectID)
            THROW 52002, 'The project has no required skills recorded.', 1;

        DECLARE @RequiredSkills INT =
            (SELECT COUNT(*) FROM dbo.Project_Skill WHERE ProjectID = @ProjectID);

        SELECT
            f.FreelancerID,
            CONCAT(f.FirstName, N' ', f.LastName) AS FreelancerName,
            f.Email,
            f.Country,
            f.JobTitle,
            f.HourlyRate,
            f.Availability,
            @RequiredSkills                        AS RequiredSkills,
            COUNT(fs.SkillID)                      AS MatchedSkills,
            SUM(CASE WHEN ps.IsMandatory = 1 THEN 1 ELSE 0 END) AS MatchedMandatorySkills,
            CONVERT(DECIMAL(5,2), 100.0 * COUNT(fs.SkillID) / @RequiredSkills) AS MatchPercent,
            dbo.fn_M4_GetFreelancerAverageRating(f.FreelancerID) AS AverageClientRating
        FROM dbo.Project_Skill AS ps
        INNER JOIN dbo.Freelancer_Skill AS fs
            ON fs.SkillID = ps.SkillID
        INNER JOIN dbo.Freelancer AS f
            ON f.FreelancerID = fs.FreelancerID
        WHERE ps.ProjectID = @ProjectID
          AND (@OnlyActive = 0 OR f.FreelancerStatus = N'Active')
        GROUP BY
            f.FreelancerID, f.FirstName, f.LastName, f.Email, f.Country,
            f.JobTitle, f.HourlyRate, f.Availability
        ORDER BY
            MatchedMandatorySkills DESC,
            MatchedSkills DESC,
            AverageClientRating DESC,
            f.FreelancerID;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH;
END;
GO


/* =========================================================
   STORED PROCEDURE 2: PROJECT REPORT
   Lists projects with proposal, assignment and payment figures.
   All parameters are optional filters.
   Result set 1: one row per project.
   Result set 2: number of projects and total budget per status.
   ========================================================= */
CREATE OR ALTER PROCEDURE dbo.usp_M5_GetProjectReport
    @ClientID      INT           = NULL,
    @ProjectStatus NVARCHAR(40)  = NULL,
    @FromDate      DATE          = NULL,
    @ToDate        DATE          = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        IF @FromDate IS NOT NULL AND @ToDate IS NOT NULL AND @FromDate > @ToDate
            THROW 52010, 'FromDate cannot be later than ToDate.', 1;

        IF @ClientID IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM dbo.Client WHERE ClientID = @ClientID)
            THROW 52011, 'Client not found.', 1;

        -- Result set 1: project details
        SELECT
            pr.ProjectID,
            pr.Title,
            pr.ClientID,
            c.Email                                       AS ClientEmail,
            pr.Budget,
            pr.Deadline,
            pr.PostedDate,
            pr.ProjectStatus,
            COALESCE(pc.TotalProposals, 0)                AS TotalProposals,
            COALESCE(pc.PendingProposals, 0)              AS PendingProposals,
            asg.AssignmentID,
            asg.AssignmentStatus,
            asg.FreelancerName                            AS AssignedFreelancer,
            asg.AgreedAmount,
            COALESCE(pm.CompletedPaid, 0)                 AS CompletedPayments,
            CASE WHEN asg.AgreedAmount IS NULL THEN NULL
                 ELSE asg.AgreedAmount - COALESCE(pm.CompletedPaid, 0)
            END                                           AS OutstandingAmount
        FROM dbo.Project AS pr
        INNER JOIN dbo.Client AS c
            ON c.ClientID = pr.ClientID
        OUTER APPLY
        (
            SELECT
                COUNT(*) AS TotalProposals,
                SUM(CASE WHEN p.ProposalStatus = N'Pending' THEN 1 ELSE 0 END) AS PendingProposals
            FROM dbo.Proposal AS p
            WHERE p.ProjectID = pr.ProjectID
        ) AS pc
        OUTER APPLY
        (
            SELECT TOP (1)
                a.AssignmentID,
                a.AssignmentStatus,
                CONCAT(f.FirstName, N' ', f.LastName) AS FreelancerName,
                p.BidAmount                           AS AgreedAmount
            FROM dbo.Assignment AS a
            INNER JOIN dbo.Proposal AS p
                ON p.ProposalID = a.ProposalID
            INNER JOIN dbo.Freelancer AS f
                ON f.FreelancerID = p.FreelancerID
            WHERE p.ProjectID = pr.ProjectID
            ORDER BY a.AssignmentID DESC
        ) AS asg
        OUTER APPLY
        (
            SELECT SUM(py.Amount) AS CompletedPaid
            FROM dbo.Payment AS py
            WHERE py.AssignmentID = asg.AssignmentID
              AND py.PaymentStatus = N'Completed'
        ) AS pm
        WHERE (@ClientID IS NULL OR pr.ClientID = @ClientID)
          AND (@ProjectStatus IS NULL OR pr.ProjectStatus = @ProjectStatus)
          AND (@FromDate IS NULL OR CONVERT(DATE, pr.PostedDate) >= @FromDate)
          AND (@ToDate   IS NULL OR CONVERT(DATE, pr.PostedDate) <= @ToDate)
        ORDER BY pr.PostedDate DESC, pr.ProjectID DESC;

        -- Result set 2: summary by status
        SELECT
            pr.ProjectStatus,
            COUNT(*)                         AS ProjectCount,
            SUM(COALESCE(pr.Budget, 0))      AS TotalBudget
        FROM dbo.Project AS pr
        WHERE (@ClientID IS NULL OR pr.ClientID = @ClientID)
          AND (@ProjectStatus IS NULL OR pr.ProjectStatus = @ProjectStatus)
          AND (@FromDate IS NULL OR CONVERT(DATE, pr.PostedDate) >= @FromDate)
          AND (@ToDate   IS NULL OR CONVERT(DATE, pr.PostedDate) <= @ToDate)
        GROUP BY pr.ProjectStatus
        ORDER BY pr.ProjectStatus;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH;
END;
GO


/* =========================================================
   STORED PROCEDURE 3: PAYMENT / REVENUE REPORT
   Result set 1: monthly revenue from completed payments
                 (gross, platform fees, net to freelancers).
   Result set 2: all payments grouped by status.
   Result set 3: completed payments grouped by payment method.
   Dates are optional and inclusive.
   ========================================================= */
CREATE OR ALTER PROCEDURE dbo.usp_M5_GetRevenueReport
    @FromDate DATE = NULL,
    @ToDate   DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        IF @FromDate IS NOT NULL AND @ToDate IS NOT NULL AND @FromDate > @ToDate
            THROW 52020, 'FromDate cannot be later than ToDate.', 1;

        -- Result set 1: monthly revenue trend
        SELECT
            YEAR(pay.PaymentDate)   AS PaymentYear,
            MONTH(pay.PaymentDate)  AS PaymentMonth,
            COUNT(*)                AS CompletedPayments,
            SUM(pay.Amount)         AS GrossAmount,
            SUM(pay.PlatformFee)    AS PlatformRevenue,
            SUM(COALESCE(dbo.fn_M4_CalculateNetPayment(pay.Amount, pay.PlatformFee), 0)) AS NetToFreelancers
        FROM dbo.Payment AS pay
        WHERE pay.PaymentStatus = N'Completed'
          AND pay.PaymentDate IS NOT NULL
          AND (@FromDate IS NULL OR CONVERT(DATE, pay.PaymentDate) >= @FromDate)
          AND (@ToDate   IS NULL OR CONVERT(DATE, pay.PaymentDate) <= @ToDate)
        GROUP BY YEAR(pay.PaymentDate), MONTH(pay.PaymentDate)
        ORDER BY PaymentYear, PaymentMonth;

        -- Result set 2: payments by status
        SELECT
            pay.PaymentStatus,
            COUNT(*)         AS PaymentCount,
            SUM(pay.Amount)  AS TotalAmount
        FROM dbo.Payment AS pay
        WHERE (@FromDate IS NULL OR pay.PaymentDate IS NULL OR CONVERT(DATE, pay.PaymentDate) >= @FromDate)
          AND (@ToDate   IS NULL OR pay.PaymentDate IS NULL OR CONVERT(DATE, pay.PaymentDate) <= @ToDate)
        GROUP BY pay.PaymentStatus
        ORDER BY pay.PaymentStatus;

        -- Result set 3: completed payments by method
        SELECT
            COALESCE(pay.PaymentMethod, N'Not specified') AS PaymentMethod,
            COUNT(*)                                      AS CompletedPayments,
            SUM(pay.Amount)                               AS TotalAmount
        FROM dbo.Payment AS pay
        WHERE pay.PaymentStatus = N'Completed'
          AND pay.PaymentDate IS NOT NULL
          AND (@FromDate IS NULL OR CONVERT(DATE, pay.PaymentDate) >= @FromDate)
          AND (@ToDate   IS NULL OR CONVERT(DATE, pay.PaymentDate) <= @ToDate)
        GROUP BY COALESCE(pay.PaymentMethod, N'Not specified')
        ORDER BY TotalAmount DESC;
    END TRY
    BEGIN CATCH
        THROW;
    END CATCH;
END;
GO


/* =========================================================
   TEST / SCREENSHOT QUERIES
   Run these after sample data exists. Take a screenshot of
   each result for report Section 3.
   ========================================================= */

-- Views
SELECT * FROM dbo.vw_M5_FreelancerProjectSummary ORDER BY FreelancerID;
SELECT * FROM dbo.vw_M5_ClientProjectSummary     ORDER BY ClientID;
SELECT * FROM dbo.vw_M5_ProjectPaymentSummary    ORDER BY AssignmentID;
SELECT * FROM dbo.vw_M5_AIServiceCategoryReport  ORDER BY CategoryID;
GO

-- Stored procedures (replace 1 with real IDs from your sample data)
EXEC dbo.usp_M5_FindFreelancersForProject @ProjectID = 1;
EXEC dbo.usp_M5_GetProjectReport;
EXEC dbo.usp_M5_GetProjectReport @ProjectStatus = N'Open';
EXEC dbo.usp_M5_GetRevenueReport;
EXEC dbo.usp_M5_GetRevenueReport @FromDate = '2026-01-01', @ToDate = '2026-12-31';
GO

-- Error handling demonstration (should raise a clear error message)
-- EXEC dbo.usp_M5_FindFreelancersForProject @ProjectID = 99999;
-- EXEC dbo.usp_M5_GetRevenueReport @FromDate = '2026-12-31', @ToDate = '2026-01-01';
GO

/* =========================================================
   OBJECT VERIFICATION
   ========================================================= */
SELECT
    o.type_desc,
    SCHEMA_NAME(o.schema_id) AS SchemaName,
    o.name AS ObjectName
FROM sys.objects AS o
WHERE o.name LIKE N'%[_]M5[_]%'
ORDER BY o.type_desc, o.name;
GO