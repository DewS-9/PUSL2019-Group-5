
USE AI_Freelancing_Platform;
GO

-- 1. Freelancer authentication column

IF COL_LENGTH('dbo.Freelancer', 'PasswordHash') IS NULL
BEGIN
    ALTER TABLE dbo.Freelancer
    ADD PasswordHash NVARCHAR(255) NULL;
END;
GO

-- 2. AI category sample data

INSERT INTO dbo.AI_Category
    (CategoryName, Description)

SELECT v.CategoryName, v.Description

FROM (VALUES
    ('Programming', 'Programming and software development'),
    ('Machine Learning', 'Machine learning models and algorithms'),
    ('Data Science', 'Data analysis and predictive modelling'),
    ('Database Management', 'Database design and management'),
    ('Computer Vision', 'Image and video processing'),
    ('Natural Language Processing', 'Text and language processing'),
    ('Deep Learning', 'Neural networks and deep learning'),
    ('Generative AI', 'AI content generation'),
    ('Data Engineering', 'Data pipeline development'),
    ('Data Visualization', 'Interactive data visualization')
) AS v(CategoryName, Description)

WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.AI_Category c
    WHERE c.CategoryName = v.CategoryName
);
GO

-- 3. AI skill sample data

INSERT INTO dbo.AI_Skill
    (CategoryID, SkillName, Description)

SELECT c.CategoryID, v.SkillName, v.Description

FROM (VALUES
    ('Programming', 'Python',
     'Python programming'),

    ('Machine Learning', 'Machine Learning',
     'Machine learning algorithms'),

    ('Data Science', 'Data Science',
     'Data analysis and modelling'),

    ('Database Management', 'SQL',
     'Relational database queries'),

    ('Computer Vision', 'Computer Vision',
     'Image recognition and processing'),

    ('Natural Language Processing', 'NLP',
     'Natural language processing'),

    ('Deep Learning', 'TensorFlow',
     'Deep learning framework'),

    ('Deep Learning', 'PyTorch',
     'Neural network development'),

    ('Generative AI', 'Generative AI',
     'AI content generation'),

    ('Data Engineering', 'Data Engineering',
     'Data pipeline development'),

    ('Data Visualization', 'Power BI',
     'Interactive data visualization')

) AS v(CategoryName, SkillName, Description)

INNER JOIN dbo.AI_Category c
    ON c.CategoryName = v.CategoryName

WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.AI_Skill s
    WHERE s.CategoryID = c.CategoryID
    AND s.SkillName = v.SkillName
);
GO

-- 4. AI service sample data

INSERT INTO dbo.AI_Service
    (CategoryID, ServiceName, Description, StandardRate)

SELECT
    c.CategoryID,
    v.ServiceName,
    v.Description,
    v.StandardRate

FROM (VALUES

    ('Programming',
     'Python Development',
     'Python programming and automation',
     100.00),

    ('Machine Learning',
     'Machine Learning Development',
     'Develop machine learning models',
     250.00),

    ('Data Science',
     'Data Analysis',
     'Statistical analysis and data insights',
     150.00),

    ('Database Management',
     'Database Development',
     'SQL database design and development',
     120.00),

    ('Computer Vision',
     'Computer Vision Solutions',
     'Image recognition and classification',
     300.00),

    ('Natural Language Processing',
     'AI Chatbot Development',
     'Intelligent chatbot development',
     200.00),

    ('Deep Learning',
     'Deep Learning Development',
     'Neural network development',
     350.00),

    ('Generative AI',
     'Generative AI Solutions',
     'AI content generation solutions',
     250.00),

    ('Data Engineering',
     'Data Pipeline Development',
     'Data processing and integration',
     200.00),

    ('Data Visualization',
     'Dashboard Development',
     'Interactive data dashboards',
     150.00)

) AS v(CategoryName, ServiceName, Description, StandardRate)

INNER JOIN dbo.AI_Category c
    ON c.CategoryName = v.CategoryName

WHERE NOT EXISTS (
    SELECT 1
    FROM dbo.AI_Service s
    WHERE s.CategoryID = c.CategoryID
    AND s.ServiceName = v.ServiceName
);
GO

-- 5. Verify catalogue records

SELECT * FROM dbo.AI_Category;

SELECT * FROM dbo.AI_Skill;

SELECT * FROM dbo.AI_Service;
GO
