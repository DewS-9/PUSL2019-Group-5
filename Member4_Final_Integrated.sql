/*
PUSL2019 - AI Projects and Services Freelancing Platform
MEMBER 4 - ASSIGNMENT, PROJECT TRACKING, PAYMENT AND REVIEW SUPPORT
Database: AI_Freelancing_Platform
SQL Server / T-SQL

IMPORTANT
- Run the group's IMR.sql first. This script EXTENDS the existing schema.
- It does NOT recreate Assignment, Payment, Review, Client_Review or
  Freelancer_Review.
- It uses the exact table and column names from the group's IMR.sql.
- Review subtype validation triggers already exist in IMR.sql. This script
  does not duplicate them.
- The triggers/functions below are designed for the schema supplied by the group.
- Test in a practice copy/database before using the group's shared database.

MEMBER 4 OBJECTS
Triggers:
  1. TR_M4_Assignment_UpdateProjectAndProposal
  2. TR_M4_Payment_PreventOverpayment

Scalar UDFs:
  1. fn_M4_CalculateNetPayment
  2. fn_M4_GetFreelancerAverageRating

The group's schema has:
  Assignment(AssignmentID, ProposalID, StartDate, EndDate,
             AssignmentStatus, Outcome)
  Proposal(ProposalID, FreelancerID, ProjectID, ProposalStatus, BidAmount, ...)
  Project(ProjectID, ProjectStatus, ...)
  Payment(PaymentID, AssignmentID, Amount, PaymentDate, PaymentMethod,
          PaymentStatus, PaymentReference, PlatformFee)
  Review(ReviewID, AssignmentID, ReviewerType, Rating, Comment, ReviewDate)
  Client_Review(ReviewID, DeliveryScore, QualityScore)
  Freelancer_Review(ReviewID, PaymentScore, CommunicationScore)
*/

USE AI_Freelancing_Platform;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

/* =========================================================
   TRIGGER 1:
   When an assignment is created, mark its proposal as Accepted
   and its project as Assigned.

   When AssignmentStatus changes later, synchronize ProjectStatus.
   Status mapping:
      Active       -> Assigned
      In Progress  -> In Progress
      Completed    -> Completed
      Cancelled    -> Open

   This supports the group's existing Assignment table; it does not
   add extra columns or create a second Assignment table.
   ========================================================= */
CREATE OR ALTER TRIGGER dbo.TR_M4_Assignment_UpdateProjectAndProposal
ON dbo.Assignment
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    -- Only process project-status synchronization when rows are inserted
    -- or when AssignmentStatus is part of an UPDATE statement.
    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        -- Reject an assignment if its proposal has already been rejected.
        IF EXISTS
        (
            SELECT 1
            FROM inserted i
            INNER JOIN dbo.Proposal p
                ON p.ProposalID = i.ProposalID
            WHERE p.ProposalStatus IN (N'Rejected', N'Withdrawn')
        )
        BEGIN
            THROW 51001,
                'A rejected or withdrawn proposal cannot be assigned.',
                1;
        END;

        -- An assignment represents the selected proposal.
        UPDATE p
           SET p.ProposalStatus = N'Accepted'
        FROM dbo.Proposal AS p
        INNER JOIN inserted AS i
            ON i.ProposalID = p.ProposalID;

        -- Synchronize each related project to its assignment status.
        UPDATE pr
           SET pr.ProjectStatus =
               CASE
                   WHEN i.AssignmentStatus = N'Completed' THEN N'Completed'
                   WHEN i.AssignmentStatus = N'In Progress' THEN N'In Progress'
                   WHEN i.AssignmentStatus = N'Cancelled' THEN N'Open'
                   ELSE N'Assigned'
               END
        FROM dbo.Project AS pr
        INNER JOIN dbo.Proposal AS p
            ON p.ProjectID = pr.ProjectID
        INNER JOIN inserted AS i
            ON i.ProposalID = p.ProposalID;
    END;
END;
GO


/* =========================================================
   TRIGGER 2:
   Prevent completed payments for an assignment from exceeding
   the accepted proposal's BidAmount.

   Only PaymentStatus = 'Completed' counts as money paid.
   Pending, Failed and Refunded payments are not included.

   The trigger handles multi-row INSERT/UPDATE statements and
   checks both old and new assignment IDs when a payment is moved.
   ========================================================= */
CREATE OR ALTER TRIGGER dbo.TR_M4_Payment_PreventOverpayment
ON dbo.Payment
AFTER INSERT, UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM
        (
            SELECT
                affected.AssignmentID,
                COALESCE(SUM(
                    CASE
                        WHEN pay.PaymentStatus = N'Completed'
                        THEN pay.Amount
                        ELSE CONVERT(DECIMAL(14,2), 0)
                    END
                ), 0) AS TotalCompleted
            FROM
            (
                SELECT AssignmentID FROM inserted
                UNION
                SELECT AssignmentID FROM deleted
            ) AS affected
            LEFT JOIN dbo.Payment AS pay
                ON pay.AssignmentID = affected.AssignmentID
            GROUP BY affected.AssignmentID
        ) AS totals
        INNER JOIN dbo.Assignment AS a
            ON a.AssignmentID = totals.AssignmentID
        INNER JOIN dbo.Proposal AS p
            ON p.ProposalID = a.ProposalID
        WHERE totals.TotalCompleted > p.BidAmount
    )
    BEGIN
        THROW 51002,
            'Completed payments cannot exceed the agreed proposal BidAmount.',
            1;
    END;
END;
GO


/* =========================================================
   UDF 1:
   Calculate the amount remaining after deducting the platform fee.

   The group's Payment table stores Amount and PlatformFee.
   This function accepts both values so it can be reused in queries.
   ========================================================= */
CREATE OR ALTER FUNCTION dbo.fn_M4_CalculateNetPayment
(
    @PaymentAmount DECIMAL(14,2),
    @PlatformFee   DECIMAL(14,2)
)
RETURNS DECIMAL(14,2)
AS
BEGIN
    IF @PaymentAmount IS NULL OR @PlatformFee IS NULL
        RETURN NULL;

    IF @PaymentAmount < 0 OR @PlatformFee < 0
        RETURN NULL;

    IF @PlatformFee > @PaymentAmount
        RETURN NULL;

    RETURN CONVERT(DECIMAL(14,2), @PaymentAmount - @PlatformFee);
END;
GO


/* =========================================================
   UDF 2:
   Calculate the average rating received by a freelancer.

   Relationship path:
      Freelancer -> Proposal -> Assignment -> Review
   Only client-authored reviews are counted.
   ========================================================= */
CREATE OR ALTER FUNCTION dbo.fn_M4_GetFreelancerAverageRating
(
    @FreelancerID INT
)
RETURNS DECIMAL(4,2)
AS
BEGIN
    DECLARE @AverageRating DECIMAL(4,2);

    SELECT @AverageRating =
        CONVERT(DECIMAL(4,2), AVG(CONVERT(DECIMAL(5,2), r.Rating)))
    FROM dbo.Review AS r
    INNER JOIN dbo.Assignment AS a
        ON a.AssignmentID = r.AssignmentID
    INNER JOIN dbo.Proposal AS p
        ON p.ProposalID = a.ProposalID
    WHERE p.FreelancerID = @FreelancerID
      AND r.ReviewerType = N'Client';

    RETURN @AverageRating;
END;
GO


/* =========================================================
   TEST / VERIFICATION QUERIES
   These SELECT statements are safe to run after the group schema
   and this Member 4 script have been created.
   ========================================================= */

-- 1. Check assignment, selected freelancer and project status.
SELECT
    a.AssignmentID,
    a.AssignmentStatus,
    a.StartDate,
    a.EndDate,
    p.ProposalID,
    p.ProposalStatus,
    p.FreelancerID,
    pr.ProjectID,
    pr.Title AS ProjectTitle,
    pr.ProjectStatus,
    p.BidAmount AS AgreedBidAmount
FROM dbo.Assignment AS a
INNER JOIN dbo.Proposal AS p
    ON p.ProposalID = a.ProposalID
INNER JOIN dbo.Project AS pr
    ON pr.ProjectID = p.ProjectID
ORDER BY a.AssignmentID;
GO

-- 2. Payment ledger and calculated freelancer net amount.
SELECT
    pay.PaymentID,
    pay.AssignmentID,
    pay.Amount,
    pay.PlatformFee,
    dbo.fn_M4_CalculateNetPayment(pay.Amount, pay.PlatformFee)
        AS NetPaymentAmount,
    pay.PaymentDate,
    pay.PaymentMethod,
    pay.PaymentStatus,
    pay.PaymentReference
FROM dbo.Payment AS pay
ORDER BY pay.PaymentID;
GO

-- 3. Total completed payments and remaining amount per assignment.
SELECT
    a.AssignmentID,
    p.BidAmount AS AgreedAmount,
    COALESCE(SUM(
        CASE WHEN pay.PaymentStatus = N'Completed'
             THEN pay.Amount ELSE 0 END
    ), 0) AS TotalCompletedPayments,
    p.BidAmount - COALESCE(SUM(
        CASE WHEN pay.PaymentStatus = N'Completed'
             THEN pay.Amount ELSE 0 END
    ), 0) AS OutstandingAmount
FROM dbo.Assignment AS a
INNER JOIN dbo.Proposal AS p
    ON p.ProposalID = a.ProposalID
LEFT JOIN dbo.Payment AS pay
    ON pay.AssignmentID = a.AssignmentID
GROUP BY a.AssignmentID, p.BidAmount
ORDER BY a.AssignmentID;
GO

-- 4. Average rating for each freelancer (including freelancers
-- who do not yet have a client review; their average will be NULL).
SELECT
    f.FreelancerID,
    f.FirstName,
    f.LastName,
    dbo.fn_M4_GetFreelancerAverageRating(f.FreelancerID)
        AS AverageClientRating
FROM dbo.Freelancer AS f
ORDER BY f.FreelancerID;
GO

-- 5. Review details, including the subtype-specific scores.
SELECT
    r.ReviewID,
    r.AssignmentID,
    r.ReviewerType,
    r.Rating,
    r.Comment,
    r.ReviewDate,
    cr.DeliveryScore,
    cr.QualityScore,
    fr.PaymentScore,
    fr.CommunicationScore
FROM dbo.Review AS r
LEFT JOIN dbo.Client_Review AS cr
    ON cr.ReviewID = r.ReviewID
LEFT JOIN dbo.Freelancer_Review AS fr
    ON fr.ReviewID = r.ReviewID
ORDER BY r.ReviewID;
GO


/* =========================================================
   TRANSACTION MANAGEMENT EXAMPLE (TEMPLATE ONLY)
   Demonstrates that assignment creation can be treated as one
   transaction. Replace @ProposalID with a real pending proposal.
   Do not run this template until you have suitable test data.

   Uncomment and execute separately after checking the IDs/status.
   ========================================================= */

-- DECLARE @ProposalID INT = 1; -- Replace with a real proposal ID.
-- BEGIN TRY
--     BEGIN TRANSACTION;
--
--     IF NOT EXISTS
--     (
--         SELECT 1
--         FROM dbo.Proposal
--         WHERE ProposalID = @ProposalID
--           AND ProposalStatus IN (N'Pending', N'Accepted')
--     )
--         THROW 51003, 'Proposal not found or not eligible for assignment.', 1;
--
--     IF EXISTS
--     (
--         SELECT 1
--         FROM dbo.Assignment
--         WHERE ProposalID = @ProposalID
--     )
--         THROW 51004, 'This proposal already has an assignment.', 1;
--
--     INSERT INTO dbo.Assignment
--         (ProposalID, StartDate, AssignmentStatus)
--     VALUES
--         (@ProposalID, CONVERT(date, GETDATE()), N'Active');
--
--     -- Trigger 1 updates ProposalStatus and ProjectStatus.
--     COMMIT TRANSACTION;
-- END TRY
-- BEGIN CATCH
--     IF @@TRANCOUNT > 0
--         ROLLBACK TRANSACTION;
--     THROW;
-- END CATCH;
-- GO


/* =========================================================
   OBJECT VERIFICATION
   ========================================================= */
SELECT
    o.type_desc,
    SCHEMA_NAME(o.schema_id) AS SchemaName,
    o.name AS ObjectName
FROM sys.objects AS o
WHERE o.name IN
(
    N'TR_M4_Assignment_UpdateProjectAndProposal',
    N'TR_M4_Payment_PreventOverpayment',
    N'fn_M4_CalculateNetPayment',
    N'fn_M4_GetFreelancerAverageRating'
)
ORDER BY o.type_desc, o.name;
GO
