IF DB_ID(N'AI_Freelancing_Platform') IS NULL
BEGIN
    CREATE DATABASE AI_Freelancing_Platform;
END;
GO

USE AI_Freelancing_Platform;
GO

/* =========================================================
   1. STAFF
   ========================================================= */
CREATE TABLE dbo.Staff
(
    StaffID          INT IDENTITY(1,1) NOT NULL,
    FullName         NVARCHAR(150) NOT NULL,
    Email            NVARCHAR(254) NOT NULL,
    Role             NVARCHAR(60) NOT NULL,
    CONSTRAINT PK_Staff PRIMARY KEY (StaffID),
    CONSTRAINT UQ_Staff_Email UNIQUE (Email)
);
GO

/* =========================================================
   2. AI CATEGORY
   One category can contain many services and skills.
   A staff member can manage multiple categories.
   ========================================================= */
CREATE TABLE dbo.AI_Category
(
    CategoryID       INT IDENTITY(1,1) NOT NULL,
    CategoryName     NVARCHAR(120) NOT NULL,
    Description      NVARCHAR(1000) NULL,
    StaffID          INT NULL,
    CONSTRAINT PK_AI_Category PRIMARY KEY (CategoryID),
    CONSTRAINT UQ_AI_Category_CategoryName UNIQUE (CategoryName),
    CONSTRAINT FK_AI_Category_Staff
        FOREIGN KEY (StaffID) REFERENCES dbo.Staff(StaffID)
        ON DELETE SET NULL
);
GO

/* =========================================================
   3. AI SERVICE
   Each service belongs to one category.
   ========================================================= */
CREATE TABLE dbo.AI_Service
(
    ServiceID        INT IDENTITY(1,1) NOT NULL,
    CategoryID       INT NOT NULL,
    ServiceName      NVARCHAR(150) NOT NULL,
    Description      NVARCHAR(1000) NULL,
    StandardRate     DECIMAL(12,2) NULL,
    CONSTRAINT PK_AI_Service PRIMARY KEY (ServiceID),
    CONSTRAINT FK_AI_Service_Category
        FOREIGN KEY (CategoryID) REFERENCES dbo.AI_Category(CategoryID),
    CONSTRAINT CK_AI_Service_StandardRate
        CHECK (StandardRate IS NULL OR StandardRate >= 0)
);
GO


/* =========================================================
   4. AI SKILL
   Each skill belongs to one category.
   ========================================================= */
CREATE TABLE dbo.AI_Skill
(
    SkillID          INT IDENTITY(1,1) NOT NULL,
    CategoryID       INT NOT NULL,
    SkillName        NVARCHAR(120) NOT NULL,
    Description      NVARCHAR(1000) NULL,
    CONSTRAINT PK_AI_Skill PRIMARY KEY (SkillID),
    CONSTRAINT FK_AI_Skill_Category
        FOREIGN KEY (CategoryID) REFERENCES dbo.AI_Category(CategoryID),
    CONSTRAINT UQ_AI_Skill_Category_SkillName
        UNIQUE (CategoryID, SkillName)
);
GO

/* =========================================================
   5. FREELANCER
   ========================================================= */
CREATE TABLE dbo.Freelancer
(
    FreelancerID     INT IDENTITY(1,1) NOT NULL,
    FirstName        NVARCHAR(80) NOT NULL,
    LastName         NVARCHAR(80) NOT NULL,
    Email            NVARCHAR(254) NOT NULL,
    Phone            NVARCHAR(30) NULL,
    Country          NVARCHAR(100) NULL,
    JobTitle         NVARCHAR(120) NULL,
    PortfolioURL     NVARCHAR(500) NULL,
    HourlyRate       DECIMAL(12,2) NULL,
    Availability     NVARCHAR(50) NULL,
    JoinDate         DATE NOT NULL
        CONSTRAINT DF_Freelancer_JoinDate DEFAULT (CONVERT(date, GETDATE())),
    FreelancerStatus NVARCHAR(30) NOT NULL
        CONSTRAINT DF_Freelancer_Status DEFAULT (N'Active'),
    CONSTRAINT PK_Freelancer PRIMARY KEY (FreelancerID),
    CONSTRAINT UQ_Freelancer_Email UNIQUE (Email),
    CONSTRAINT CK_Freelancer_HourlyRate
        CHECK (HourlyRate IS NULL OR HourlyRate >= 0)
);
GO


/* =========================================================
   6. FREELANCER OFFERS AI SERVICE (M:N)
   Relationship attributes: CustomRate, DeliveryDays.
   ========================================================= */
CREATE TABLE dbo.Freelancer_Service
(
    FreelancerID     INT NOT NULL,
    ServiceID        INT NOT NULL,
    CustomRate       DECIMAL(12,2) NULL,
    DeliveryDays     INT NULL,
    CONSTRAINT PK_Freelancer_Service
        PRIMARY KEY (FreelancerID, ServiceID),
    CONSTRAINT FK_FS_Freelancer
        FOREIGN KEY (FreelancerID) REFERENCES dbo.Freelancer(FreelancerID)
        ON DELETE CASCADE,
    CONSTRAINT FK_FS_Service
        FOREIGN KEY (ServiceID) REFERENCES dbo.AI_Service(ServiceID)
        ON DELETE CASCADE,
    CONSTRAINT CK_FS_CustomRate
        CHECK (CustomRate IS NULL OR CustomRate >= 0),
    CONSTRAINT CK_FS_DeliveryDays
        CHECK (DeliveryDays IS NULL OR DeliveryDays >= 0)
);
GO


/* =========================================================
   7. FREELANCER HAS SKILL (M:N)
   Relationship attributes: ProficiencyLevel, YearsOfExperience.
   ========================================================= */
CREATE TABLE dbo.Freelancer_Skill
(
    FreelancerID       INT NOT NULL,
    SkillID            INT NOT NULL,
    ProficiencyLevel   NVARCHAR(50) NULL,
    YearsOfExperience  DECIMAL(4,1) NULL,
    CONSTRAINT PK_Freelancer_Skill
        PRIMARY KEY (FreelancerID, SkillID),
    CONSTRAINT FK_FSkill_Freelancer
        FOREIGN KEY (FreelancerID) REFERENCES dbo.Freelancer(FreelancerID)
        ON DELETE CASCADE,
    CONSTRAINT FK_FSkill_Skill
        FOREIGN KEY (SkillID) REFERENCES dbo.AI_Skill(SkillID)
        ON DELETE CASCADE,
    CONSTRAINT CK_FSkill_Years
        CHECK (YearsOfExperience IS NULL OR YearsOfExperience >= 0)
);
GO

/* =========================================================
   8. CLIENT (SUPERTYPE)
   ClientType identifies the disjoint subtype.
   ========================================================= */
CREATE TABLE dbo.Client
(
    ClientID         INT IDENTITY(1,1) NOT NULL,
    Email            NVARCHAR(254) NOT NULL,
    Phone            NVARCHAR(30) NULL,
    AddressLine      NVARCHAR(250) NULL,
    City             NVARCHAR(100) NULL,
    Country          NVARCHAR(100) NULL,
    JoinDate         DATE NOT NULL
        CONSTRAINT DF_Client_JoinDate DEFAULT (CONVERT(date, GETDATE())),
    ClientStatus     NVARCHAR(30) NOT NULL
        CONSTRAINT DF_Client_Status DEFAULT (N'Active'),
    ClientType       NVARCHAR(20) NOT NULL,
    CONSTRAINT PK_Client PRIMARY KEY (ClientID),
    CONSTRAINT UQ_Client_Email UNIQUE (Email),
    CONSTRAINT CK_Client_Type
        CHECK (ClientType IN (N'Individual', N'Organization'))
);
GO

/* =========================================================
   9. INDIVIDUAL CLIENT (CLIENT SUBTYPE)
   ========================================================= */
CREATE TABLE dbo.Individual_Client
(
    ClientID         INT NOT NULL,
    Occupation       NVARCHAR(120) NULL,
    CONSTRAINT PK_Individual_Client PRIMARY KEY (ClientID),
    CONSTRAINT FK_Individual_Client_Client
        FOREIGN KEY (ClientID) REFERENCES dbo.Client(ClientID)
        ON DELETE CASCADE
);
GO

/* =========================================================
   10. ORGANIZATION CLIENT (CLIENT SUBTYPE)
   ========================================================= */
CREATE TABLE dbo.Organization_Client
(
    ClientID         INT NOT NULL,
    ContactPerson    NVARCHAR(150) NULL,
    Industry         NVARCHAR(120) NULL,
    RegistrationNo   NVARCHAR(100) NULL,
    CONSTRAINT PK_Organization_Client PRIMARY KEY (ClientID),
    CONSTRAINT FK_Organization_Client_Client
        FOREIGN KEY (ClientID) REFERENCES dbo.Client(ClientID)
        ON DELETE CASCADE,
    CONSTRAINT UQ_Organization_RegistrationNo UNIQUE (RegistrationNo)
);
GO

/* =========================================================
   11. PROJECT
   A client posts projects. Each project belongs to one client.
   ========================================================= */
CREATE TABLE dbo.Project
(
    ProjectID        INT IDENTITY(1,1) NOT NULL,
    ClientID         INT NOT NULL,
    Title            NVARCHAR(200) NOT NULL,
    Description      NVARCHAR(MAX) NULL,
    Budget           DECIMAL(14,2) NULL,
    Deadline         DATE NULL,
    PostedDate       DATETIME2(0) NOT NULL
        CONSTRAINT DF_Project_PostedDate DEFAULT (SYSDATETIME()),
    ProjectStatus    NVARCHAR(40) NOT NULL
        CONSTRAINT DF_Project_Status DEFAULT (N'Open'),
    ProposalCount    INT NOT NULL
        CONSTRAINT DF_Project_ProposalCount DEFAULT (0),
    CONSTRAINT PK_Project PRIMARY KEY (ProjectID),
    CONSTRAINT FK_Project_Client
        FOREIGN KEY (ClientID) REFERENCES dbo.Client(ClientID),
    CONSTRAINT CK_Project_Budget CHECK (Budget IS NULL OR Budget >= 0),
    CONSTRAINT CK_Project_ProposalCount CHECK (ProposalCount >= 0)
);
GO

/* =========================================================
   12. PROJECT REQUIREMENT (WEAK ENTITY)
   RequirementNo is the partial key; ProjectID + RequirementNo
   form the composite primary key.
   ========================================================= */
CREATE TABLE dbo.Project_Requirement
(
    ProjectID        INT NOT NULL,
    RequirementNo    INT NOT NULL,
    RequirementTitle NVARCHAR(200) NOT NULL,
    Description      NVARCHAR(1000) NULL,
    Priority         NVARCHAR(30) NULL,
    CONSTRAINT PK_Project_Requirement
        PRIMARY KEY (ProjectID, RequirementNo),
    CONSTRAINT FK_Project_Requirement_Project
        FOREIGN KEY (ProjectID) REFERENCES dbo.Project(ProjectID)
        ON DELETE CASCADE,
    CONSTRAINT CK_Project_Requirement_No CHECK (RequirementNo > 0)
);
GO

/* =========================================================
   13. PROJECT REQUIRES SKILL (M:N)
   ========================================================= */
CREATE TABLE dbo.Project_Skill
(
    ProjectID        INT NOT NULL,
    SkillID          INT NOT NULL,
    RequiredLevel    NVARCHAR(50) NULL,
    IsMandatory      BIT NOT NULL
        CONSTRAINT DF_Project_Skill_Mandatory DEFAULT (1),
    CONSTRAINT PK_Project_Skill PRIMARY KEY (ProjectID, SkillID),
    CONSTRAINT FK_Project_Skill_Project
        FOREIGN KEY (ProjectID) REFERENCES dbo.Project(ProjectID)
        ON DELETE CASCADE,
    CONSTRAINT FK_Project_Skill_Skill
        FOREIGN KEY (SkillID) REFERENCES dbo.AI_Skill(SkillID)
);
GO


/* =========================================================
   14. PROPOSAL
   A freelancer submits a proposal for a project.
   ========================================================= */
CREATE TABLE dbo.Proposal
(
    ProposalID       INT IDENTITY(1,1) NOT NULL,
    FreelancerID     INT NOT NULL,
    ProjectID        INT NOT NULL,
    CoverLetter      NVARCHAR(MAX) NULL,
    BidAmount        DECIMAL(14,2) NOT NULL,
    EstimatedDays    INT NULL,
    SubmittedDate    DATETIME2(0) NOT NULL
        CONSTRAINT DF_Proposal_SubmittedDate DEFAULT (SYSDATETIME()),
    ProposalStatus   NVARCHAR(40) NOT NULL
        CONSTRAINT DF_Proposal_Status DEFAULT (N'Pending'),
    CONSTRAINT PK_Proposal PRIMARY KEY (ProposalID),
    CONSTRAINT FK_Proposal_Freelancer
        FOREIGN KEY (FreelancerID) REFERENCES dbo.Freelancer(FreelancerID),
    CONSTRAINT FK_Proposal_Project
        FOREIGN KEY (ProjectID) REFERENCES dbo.Project(ProjectID)
        ON DELETE CASCADE,
    CONSTRAINT CK_Proposal_BidAmount CHECK (BidAmount >= 0),
    CONSTRAINT CK_Proposal_EstimatedDays
        CHECK (EstimatedDays IS NULL OR EstimatedDays >= 0),
    CONSTRAINT UQ_Proposal_Freelancer_Project
        UNIQUE (FreelancerID, ProjectID)
);
GO


/* =========================================================
   15. ASSIGNMENT
   An accepted proposal may produce one assignment.
   ========================================================= */
CREATE TABLE dbo.Assignment
(
    AssignmentID     INT IDENTITY(1,1) NOT NULL,
    ProposalID       INT NOT NULL,
    StartDate        DATE NULL,
    EndDate          DATE NULL,
    AssignmentStatus NVARCHAR(40) NOT NULL
        CONSTRAINT DF_Assignment_Status DEFAULT (N'Active'),
    Outcome          NVARCHAR(500) NULL,
    CONSTRAINT PK_Assignment PRIMARY KEY (AssignmentID),
    CONSTRAINT UQ_Assignment_Proposal UNIQUE (ProposalID),
    CONSTRAINT FK_Assignment_Proposal
        FOREIGN KEY (ProposalID) REFERENCES dbo.Proposal(ProposalID),
    CONSTRAINT CK_Assignment_Dates
        CHECK (EndDate IS NULL OR StartDate IS NULL OR EndDate >= StartDate)
);
GO


/* =========================================================
   16. MILESTONE
   One assignment can have multiple milestones.
   ========================================================= */
CREATE TABLE dbo.Milestone
(
    MilestoneID      INT IDENTITY(1,1) NOT NULL,
    AssignmentID     INT NOT NULL,
    Title            NVARCHAR(200) NOT NULL,
    Description      NVARCHAR(1000) NULL,
    DueDate          DATE NULL,
    CompletedDate    DATE NULL,
    MilestoneStatus  NVARCHAR(40) NOT NULL
        CONSTRAINT DF_Milestone_Status DEFAULT (N'Pending'),
    CONSTRAINT PK_Milestone PRIMARY KEY (MilestoneID),
    CONSTRAINT FK_Milestone_Assignment
        FOREIGN KEY (AssignmentID) REFERENCES dbo.Assignment(AssignmentID)
        ON DELETE CASCADE
);
GO


/* =========================================================
   17. PAYMENT
   An assignment can have multiple payments.
   ========================================================= */
CREATE TABLE dbo.Payment
(
    PaymentID        INT IDENTITY(1,1) NOT NULL,
    AssignmentID     INT NOT NULL,
    Amount           DECIMAL(14,2) NOT NULL,
    PaymentDate      DATETIME2(0) NULL,
    PaymentMethod    NVARCHAR(50) NULL,
    PaymentStatus    NVARCHAR(40) NOT NULL
        CONSTRAINT DF_Payment_Status DEFAULT (N'Pending'),
    PaymentReference NVARCHAR(150) NULL,
    PlatformFee      DECIMAL(14,2) NOT NULL
        CONSTRAINT DF_Payment_PlatformFee DEFAULT (0),
    CONSTRAINT PK_Payment PRIMARY KEY (PaymentID),
    CONSTRAINT FK_Payment_Assignment
        FOREIGN KEY (AssignmentID) REFERENCES dbo.Assignment(AssignmentID),
    CONSTRAINT CK_Payment_Amount CHECK (Amount >= 0),
    CONSTRAINT CK_Payment_PlatformFee CHECK (PlatformFee >= 0)
);
GO


/* =========================================================
   18. REVIEW (SUPERTYPE)
   ReviewerType identifies the review subtype:
   Client or Freelancer.
   ========================================================= */
CREATE TABLE dbo.Review
(
    ReviewID         INT IDENTITY(1,1) NOT NULL,
    AssignmentID     INT NOT NULL,
    ReviewerType     NVARCHAR(20) NOT NULL,
    Rating           TINYINT NOT NULL,
    Comment          NVARCHAR(1000) NULL,
    ReviewDate       DATETIME2(0) NOT NULL
        CONSTRAINT DF_Review_Date DEFAULT (SYSDATETIME()),
    CONSTRAINT PK_Review PRIMARY KEY (ReviewID),
    CONSTRAINT FK_Review_Assignment
        FOREIGN KEY (AssignmentID) REFERENCES dbo.Assignment(AssignmentID)
        ON DELETE CASCADE,
    CONSTRAINT CK_Review_Rating CHECK (Rating BETWEEN 1 AND 5),
    CONSTRAINT CK_Review_ReviewerType
        CHECK (ReviewerType IN (N'Client', N'Freelancer')),
    CONSTRAINT UQ_Review_Assignment_ReviewerType
        UNIQUE (AssignmentID, ReviewerType)
);
GO


/* =========================================================
   19. CLIENT REVIEW (REVIEW SUBTYPE)
   ========================================================= */
CREATE TABLE dbo.Client_Review
(
    ReviewID         INT NOT NULL,
    DeliveryScore    TINYINT NULL,
    QualityScore     TINYINT NULL,
    CONSTRAINT PK_Client_Review PRIMARY KEY (ReviewID),
    CONSTRAINT FK_Client_Review_Review
        FOREIGN KEY (ReviewID) REFERENCES dbo.Review(ReviewID)
        ON DELETE CASCADE,
    CONSTRAINT CK_Client_Review_Delivery
        CHECK (DeliveryScore IS NULL OR DeliveryScore BETWEEN 1 AND 5),
    CONSTRAINT CK_Client_Review_Quality
        CHECK (QualityScore IS NULL OR QualityScore BETWEEN 1 AND 5)
);
GO


/* =========================================================
   20. FREELANCER REVIEW (REVIEW SUBTYPE)
   ========================================================= */
CREATE TABLE dbo.Freelancer_Review
(
    ReviewID            INT NOT NULL,
    PaymentScore        TINYINT NULL,
    CommunicationScore  TINYINT NULL,
    CONSTRAINT PK_Freelancer_Review PRIMARY KEY (ReviewID),
    CONSTRAINT FK_Freelancer_Review_Review
        FOREIGN KEY (ReviewID) REFERENCES dbo.Review(ReviewID)
        ON DELETE CASCADE,
    CONSTRAINT CK_Freelancer_Review_Payment
        CHECK (PaymentScore IS NULL OR PaymentScore BETWEEN 1 AND 5),
    CONSTRAINT CK_Freelancer_Review_Communication
        CHECK (CommunicationScore IS NULL OR CommunicationScore BETWEEN 1 AND 5)
);
GO


/* =========================================================
   21. COMPLAINT
   A complaint is related to a project and handled by staff.
   ========================================================= */
CREATE TABLE dbo.Complaint
(
    ComplaintID      INT IDENTITY(1,1) NOT NULL,
    ProjectID        INT NOT NULL,
    StaffID          INT NULL,
    Subject          NVARCHAR(200) NOT NULL,
    Description      NVARCHAR(MAX) NULL,
    FiledDate        DATETIME2(0) NOT NULL
        CONSTRAINT DF_Complaint_FiledDate DEFAULT (SYSDATETIME()),
    Priority         NVARCHAR(30) NULL,
    ComplaintStatus  NVARCHAR(40) NOT NULL
        CONSTRAINT DF_Complaint_Status DEFAULT (N'Pending'),
    Resolution       NVARCHAR(1000) NULL,
    ResolvedDate     DATETIME2(0) NULL,
    CONSTRAINT PK_Complaint PRIMARY KEY (ComplaintID),
    CONSTRAINT FK_Complaint_Project
        FOREIGN KEY (ProjectID) REFERENCES dbo.Project(ProjectID),
    CONSTRAINT FK_Complaint_Staff
        FOREIGN KEY (StaffID) REFERENCES dbo.Staff(StaffID)
        ON DELETE SET NULL
);
GO


/* =========================================================
   22. INDEXES FOR COMMON FOREIGN-KEY LOOKUPS
   ========================================================= */
CREATE INDEX IX_AI_Service_CategoryID
    ON dbo.AI_Service(CategoryID);

CREATE INDEX IX_AI_Skill_CategoryID
    ON dbo.AI_Skill(CategoryID);

CREATE INDEX IX_Project_ClientID
    ON dbo.Project(ClientID);

CREATE INDEX IX_Proposal_ProjectID
    ON dbo.Proposal(ProjectID);

CREATE INDEX IX_Proposal_FreelancerID
    ON dbo.Proposal(FreelancerID);

CREATE INDEX IX_Assignment_ProposalID
    ON dbo.Assignment(ProposalID);

CREATE INDEX IX_Milestone_AssignmentID
    ON dbo.Milestone(AssignmentID);

CREATE INDEX IX_Payment_AssignmentID
    ON dbo.Payment(AssignmentID);

CREATE INDEX IX_Complaint_ProjectID
    ON dbo.Complaint(ProjectID);
GO


/* =========================================================
   23. SUBTYPE VALIDATION TRIGGERS
   Ensure Client subtype agrees with ClientType.
   ========================================================= */

CREATE TRIGGER dbo.TR_Individual_Client_CheckType
ON dbo.Individual_Client
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted i
        INNER JOIN dbo.Client c
            ON c.ClientID = i.ClientID
        WHERE c.ClientType <> N'Individual'
    )
    BEGIN
        RAISERROR(
            'Individual_Client must reference a Client with ClientType = Individual.',
            16,
            1
        );

        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO


CREATE TRIGGER dbo.TR_Organization_Client_CheckType
ON dbo.Organization_Client
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted i
        INNER JOIN dbo.Client c
            ON c.ClientID = i.ClientID
        WHERE c.ClientType <> N'Organization'
    )
    BEGIN
        RAISERROR(
            'Organization_Client must reference a Client with ClientType = Organization.',
            16,
            1
        );

        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO


/* Prevent changing ClientType to a type that conflicts
   with an already existing subtype row. */

CREATE TRIGGER dbo.TR_Client_PreventInvalidTypeChange
ON dbo.Client
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF UPDATE(ClientType)
       AND EXISTS
       (
           SELECT 1
           FROM inserted i
           WHERE
               (
                   i.ClientType = N'Individual'
                   AND EXISTS
                   (
                       SELECT 1
                       FROM dbo.Organization_Client o
                       WHERE o.ClientID = i.ClientID
                   )
               )
               OR
               (
                   i.ClientType = N'Organization'
                   AND EXISTS
                   (
                       SELECT 1
                       FROM dbo.Individual_Client p
                       WHERE p.ClientID = i.ClientID
                   )
               )
       )
    BEGIN
        RAISERROR(
            'ClientType conflicts with an existing client subtype.',
            16,
            1
        );

        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO



/* =========================================================
   24. REVIEW SUBTYPE VALIDATION TRIGGERS
   Ensure Review subtype agrees with ReviewerType.
   ========================================================= */

CREATE TRIGGER dbo.TR_Client_Review_CheckType
ON dbo.Client_Review
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted i
        INNER JOIN dbo.Review r
            ON r.ReviewID = i.ReviewID
        WHERE r.ReviewerType <> N'Client'
    )
    BEGIN
        RAISERROR(
            'Client_Review must reference a Review with ReviewerType = Client.',
            16,
            1
        );

        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO


CREATE TRIGGER dbo.TR_Freelancer_Review_CheckType
ON dbo.Freelancer_Review
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF EXISTS
    (
        SELECT 1
        FROM inserted i
        INNER JOIN dbo.Review r
            ON r.ReviewID = i.ReviewID
        WHERE r.ReviewerType <> N'Freelancer'
    )
    BEGIN
        RAISERROR(
            'Freelancer_Review must reference a Review with ReviewerType = Freelancer.',
            16,
            1
        );

        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO


CREATE TRIGGER dbo.TR_Review_PreventInvalidTypeChange
ON dbo.Review
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;

    IF UPDATE(ReviewerType)
       AND EXISTS
       (
           SELECT 1
           FROM inserted i
           WHERE
               (
                   i.ReviewerType = N'Client'
                   AND EXISTS
                   (
                       SELECT 1
                       FROM dbo.Freelancer_Review f
                       WHERE f.ReviewID = i.ReviewID
                   )
               )
               OR
               (
                   i.ReviewerType = N'Freelancer'
                   AND EXISTS
                   (
                       SELECT 1
                       FROM dbo.Client_Review c
                       WHERE c.ReviewID = i.ReviewID
                   )
               )
       )
    BEGIN
        RAISERROR(
            'ReviewerType conflicts with an existing review subtype.',
            16,
            1
        );

        ROLLBACK TRANSACTION;
        RETURN;
    END;
END;
GO


/* =========================================================
   25. VERIFY CREATED TABLES
   ========================================================= */
SELECT
    TABLE_SCHEMA,
    TABLE_NAME
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;
GO

