USE AI_Freelancing_Platform;
GO

-- 1. View registered freelancers
SELECT FreelancerID, FirstName, LastName,
       JobTitle, Country, FreelancerStatus
FROM dbo.Freelancer;

-- 2. View freelancer profiles
SELECT FreelancerID, FirstName, LastName,
       JobTitle, HourlyRate, Availability, PortfolioURL
FROM dbo.Freelancer;

-- 3. View freelancer skills
SELECT f.FreelancerID, f.FirstName,
       s.SkillName, fs.ProficiencyLevel,
       fs.YearsOfExperience
FROM dbo.Freelancer_Skill fs
INNER JOIN dbo.Freelancer f
    ON fs.FreelancerID = f.FreelancerID
INNER JOIN dbo.AI_Skill s
    ON fs.SkillID = s.SkillID;

-- 4. View freelancer services
SELECT f.FreelancerID, f.FirstName,
       s.ServiceName, fs.CustomRate, fs.DeliveryDays
FROM dbo.Freelancer_Service fs
INNER JOIN dbo.Freelancer f
    ON fs.FreelancerID = f.FreelancerID
INNER JOIN dbo.AI_Service s
    ON fs.ServiceID = s.ServiceID;

-- 5. View available projects
SELECT ProjectID, Title, Description,
       Budget, Deadline, ProjectStatus
FROM dbo.Project
WHERE ProjectStatus = 'Open'
AND Deadline >= CAST(GETDATE() AS DATE);

-- 6. Search projects by keyword
SELECT ProjectID, Title, Budget, ProjectStatus
FROM dbo.Project
WHERE ProjectStatus = 'Open'
AND Deadline >= CAST(GETDATE() AS DATE)
AND (
    Title LIKE '%Python%'
    OR Description LIKE '%Python%'
);

-- 7. Filter projects by budget
SELECT ProjectID, Title, Budget
FROM dbo.Project
WHERE ProjectStatus = 'Open'
AND Deadline >= CAST(GETDATE() AS DATE)
AND Budget BETWEEN 100 AND 500;

-- 8. Filter projects by skill
SELECT p.ProjectID, p.Title, p.Budget, s.SkillName
FROM dbo.Project p
INNER JOIN dbo.Project_Skill ps
    ON p.ProjectID = ps.ProjectID
INNER JOIN dbo.AI_Skill s
    ON ps.SkillID = s.SkillID
WHERE s.SkillName = 'Python'
AND p.ProjectStatus = 'Open'
AND p.Deadline >= CAST(GETDATE() AS DATE);

-- 9. View submitted proposals
SELECT pr.ProposalID, f.FirstName,
       p.Title AS ProjectTitle,
       pr.BidAmount, pr.EstimatedDays,
       pr.SubmittedDate, pr.ProposalStatus
FROM dbo.Proposal pr
INNER JOIN dbo.Freelancer f
    ON pr.FreelancerID = f.FreelancerID
INNER JOIN dbo.Project p
    ON pr.ProjectID = p.ProjectID;

-- 10. Proposal statistics
SELECT ProposalStatus, COUNT(*) AS TotalProposals
FROM dbo.Proposal
GROUP BY ProposalStatus;

-- 11. Available project count
SELECT COUNT(*) AS AvailableProjects
FROM dbo.Project
WHERE ProjectStatus = 'Open'
AND Deadline >= CAST(GETDATE() AS DATE);

-- 12. Verify authentication column
SELECT CASE
    WHEN COL_LENGTH('dbo.Freelancer', 'PasswordHash') IS NOT NULL
    THEN 'PasswordHash column exists'
    ELSE 'PasswordHash column missing'
END AS AuthenticationCheck;