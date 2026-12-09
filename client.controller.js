const { sql, getPool } = require('../db/pool');

function asArray(value) {
  if (value === undefined || value === null || value === '') return [];
  return Array.isArray(value) ? value : [value];
}

function text(value, maxLength = 1000) {
  const result = String(value ?? '').trim();
  return result.length > maxLength ? result.slice(0, maxLength) : result;
}

function parseOptionalMoney(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : NaN;
}

function parseOptionalDate(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const date = new Date(`${raw}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? undefined : raw;
}

function renderError(res, statusCode, message) {
  return res.status(statusCode).render('error', {
    pageTitle: 'Something went wrong',
    statusCode,
    message,
  });
}

async function getClientRecord(pool, clientId) {
  const result = await pool.request()
    .input('clientId', sql.Int, clientId)
    .query(`
      SELECT c.ClientID, c.Email, c.Phone, c.AddressLine, c.City, c.Country,
             c.JoinDate, c.ClientStatus, c.ClientType,
             ic.Occupation,
             oc.ContactPerson, oc.Industry, oc.RegistrationNo
      FROM dbo.Client AS c
      LEFT JOIN dbo.Individual_Client AS ic ON ic.ClientID = c.ClientID
      LEFT JOIN dbo.Organization_Client AS oc ON oc.ClientID = c.ClientID
      WHERE c.ClientID = @clientId;
    `);
  return result.recordset[0] || null;
}

async function getSkills(pool) {
  const result = await pool.request().query(`
    SELECT s.SkillID, s.SkillName, c.CategoryName
    FROM dbo.AI_Skill AS s
    INNER JOIN dbo.AI_Category AS c ON c.CategoryID = s.CategoryID
    ORDER BY c.CategoryName, s.SkillName;
  `);
  return result.recordset;
}

function normalizeProjectForm(body) {
  const title = text(body.title, 200);
  const description = text(body.description, 10000);
  const budget = parseOptionalMoney(body.budget);
  const deadline = parseOptionalDate(body.deadline);
  const skillIds = [...new Set(asArray(body.skillIds).map(Number).filter((id) => Number.isInteger(id) && id > 0))];
  const requirementTitles = asArray(body.requirementTitle);
  const requirementDescriptions = asArray(body.requirementDescription);
  const requirementPriorities = asArray(body.requirementPriority);
  const requirements = requirementTitles
    .map((titleValue, index) => ({
      title: text(titleValue, 200),
      description: text(requirementDescriptions[index], 1000),
      priority: text(requirementPriorities[index], 30) || null,
    }))
    .filter((item) => item.title);

  return { title, description, budget, deadline, skillIds, requirements };
}

function validateProjectForm(project) {
  if (!project.title) return 'Project title is required.';
  if (project.budget !== null && Number.isNaN(project.budget)) return 'Budget must be a valid non-negative number.';
  if (project.deadline === undefined) return 'Please enter a valid deadline.';
  if (project.deadline && project.deadline < new Date().toISOString().slice(0, 10)) {
    return 'Deadline cannot be in the past.';
  }
  return null;
}

async function insertProjectDetails(transaction, projectId, project) {
  for (const [index, requirement] of project.requirements.entries()) {
    await new sql.Request(transaction)
      .input('projectId', sql.Int, projectId)
      .input('requirementNo', sql.Int, index + 1)
      .input('title', sql.NVarChar(200), requirement.title)
      .input('description', sql.NVarChar(1000), requirement.description || null)
      .input('priority', sql.NVarChar(30), requirement.priority)
      .query(`
        INSERT INTO dbo.Project_Requirement
          (ProjectID, RequirementNo, RequirementTitle, Description, Priority)
        VALUES (@projectId, @requirementNo, @title, @description, @priority);
      `);
  }

  for (const skillId of project.skillIds) {
    await new sql.Request(transaction)
      .input('projectId', sql.Int, projectId)
      .input('skillId', sql.Int, skillId)
      .input('requiredLevel', sql.NVarChar(50), 'Intermediate')
      .input('isMandatory', sql.Bit, true)
      .query(`
        INSERT INTO dbo.Project_Skill (ProjectID, SkillID, RequiredLevel, IsMandatory)
        VALUES (@projectId, @skillId, @requiredLevel, @isMandatory);
      `);
  }
}

async function dashboard(req, res) {
  try {
    const pool = await getPool();
    const client = await getClientRecord(pool, req.clientId);
    if (!client) return renderError(res, 404, 'The client profile linked to your account could not be found. Ask your administrator to check the account-to-client mapping.');

    // Member 5 reporting view: one summary row per client.
    const statsResult = await pool.request()
      .input('clientId', sql.Int, req.clientId)
      .query(`
        SELECT v.TotalProjects, v.OpenProjects, v.ActiveProjects,
               v.CompletedProjects, v.TotalBudget, v.TotalPaid,
               (SELECT COUNT(*)
                FROM dbo.Proposal pr
                INNER JOIN dbo.Project px ON px.ProjectID = pr.ProjectID
                WHERE px.ClientID = @clientId AND pr.ProposalStatus = N'Pending') AS PendingProposals
        FROM dbo.vw_M5_ClientProjectSummary AS v
        WHERE v.ClientID = @clientId;
      `);

    const recentResult = await pool.request()
      .input('clientId', sql.Int, req.clientId)
      .query(`
        SELECT TOP (5) p.ProjectID, p.Title, p.ProjectStatus, p.Budget, p.Deadline,
               (SELECT COUNT(*) FROM dbo.Proposal pr WHERE pr.ProjectID = p.ProjectID) AS ProposalTotal
        FROM dbo.Project p
        WHERE p.ClientID = @clientId
        ORDER BY p.PostedDate DESC;
      `);

    const stats = statsResult.recordset[0] || {
      TotalProjects: 0, OpenProjects: 0, ActiveProjects: 0,
      CompletedProjects: 0, TotalBudget: 0, TotalPaid: 0, PendingProposals: 0,
    };
    res.render('client/dashboard', {
      pageTitle: 'Client dashboard', client, stats, recentProjects: recentResult.recordset,
    });
  } catch (error) {
    console.error('Client dashboard error:', error);
    renderError(res, 500, 'Unable to load the client dashboard. Confirm that the database schema, Member 4 functions/triggers, and Member 5 reporting views have been installed.');
  }
}

async function showProfile(req, res) {
  try {
    const pool = await getPool();
    const client = await getClientRecord(pool, req.clientId);
    if (!client) return renderError(res, 404, 'Client profile not found.');
    res.render('client/profile', { pageTitle: 'My client profile', client, success: null, error: null });
  } catch (error) {
    console.error('Load client profile error:', error);
    renderError(res, 500, 'Unable to load the client profile.');
  }
}

async function updateProfile(req, res) {
  const email = text(req.body.email, 254);
  const phone = text(req.body.phone, 30) || null;
  const addressLine = text(req.body.addressLine, 250) || null;
  const city = text(req.body.city, 100) || null;
  const country = text(req.body.country, 100) || null;

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    const pool = await getPool();
    const client = await getClientRecord(pool, req.clientId);
    return res.status(400).render('client/profile', { pageTitle: 'My client profile', client, success: null, error: 'Enter a valid email address.' });
  }

  let transaction;
  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const clientResult = await new sql.Request(transaction)
      .input('clientId', sql.Int, req.clientId)
      .query('SELECT ClientType FROM dbo.Client WHERE ClientID = @clientId;');
    const clientType = clientResult.recordset[0]?.ClientType;
    if (!clientType) {
      await transaction.rollback();
      return renderError(res, 404, 'Client profile not found.');
    }

    await new sql.Request(transaction)
      .input('clientId', sql.Int, req.clientId)
      .input('email', sql.NVarChar(254), email)
      .input('phone', sql.NVarChar(30), phone)
      .input('addressLine', sql.NVarChar(250), addressLine)
      .input('city', sql.NVarChar(100), city)
      .input('country', sql.NVarChar(100), country)
      .query(`
        UPDATE dbo.Client
        SET Email = @email, Phone = @phone, AddressLine = @addressLine,
            City = @city, Country = @country
        WHERE ClientID = @clientId;
      `);

    if (clientType === 'Organization') {
      const contactPerson = text(req.body.contactPerson, 150) || null;
      const industry = text(req.body.industry, 120) || null;
      const registrationNo = text(req.body.registrationNo, 100) || null;
      await new sql.Request(transaction)
        .input('clientId', sql.Int, req.clientId)
        .input('contactPerson', sql.NVarChar(150), contactPerson)
        .input('industry', sql.NVarChar(120), industry)
        .input('registrationNo', sql.NVarChar(100), registrationNo)
        .query(`
          IF EXISTS (SELECT 1 FROM dbo.Organization_Client WHERE ClientID = @clientId)
            UPDATE dbo.Organization_Client
            SET ContactPerson = @contactPerson, Industry = @industry, RegistrationNo = @registrationNo
            WHERE ClientID = @clientId;
          ELSE
            INSERT INTO dbo.Organization_Client (ClientID, ContactPerson, Industry, RegistrationNo)
            VALUES (@clientId, @contactPerson, @industry, @registrationNo);
        `);
    } else if (clientType === 'Individual') {
      const occupation = text(req.body.occupation, 120) || null;
      await new sql.Request(transaction)
        .input('clientId', sql.Int, req.clientId)
        .input('occupation', sql.NVarChar(120), occupation)
        .query(`
          IF EXISTS (SELECT 1 FROM dbo.Individual_Client WHERE ClientID = @clientId)
            UPDATE dbo.Individual_Client SET Occupation = @occupation WHERE ClientID = @clientId;
          ELSE
            INSERT INTO dbo.Individual_Client (ClientID, Occupation) VALUES (@clientId, @occupation);
        `);
    } else {
      throw new Error(`Unsupported ClientType: ${clientType}`);
    }

    await transaction.commit();
    const client = await getClientRecord(pool, req.clientId);
    res.render('client/profile', { pageTitle: 'My client profile', client, success: 'Your profile has been updated.', error: null });
  } catch (error) {
    if (transaction && transaction._aborted !== true) {
      try { await transaction.rollback(); } catch (_) { /* transaction may already be rolled back */ }
    }
    console.error('Update client profile error:', error);
    const pool = await getPool();
    const client = await getClientRecord(pool, req.clientId);
    const message = error.number === 2627 || error.number === 2601
      ? 'That email address or registration number is already in use.'
      : 'Unable to save the profile. Check the submitted information and try again.';
    res.status(400).render('client/profile', { pageTitle: 'My client profile', client, success: null, error: message });
  }
}

async function listProjects(req, res) {
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('clientId', sql.Int, req.clientId)
      .query(`
        SELECT p.ProjectID, p.Title, p.Budget, p.Deadline, p.PostedDate, p.ProjectStatus,
               (SELECT COUNT(*) FROM dbo.Proposal pr WHERE pr.ProjectID = p.ProjectID) AS ProposalTotal
        FROM dbo.Project p
        WHERE p.ClientID = @clientId
        ORDER BY p.PostedDate DESC;
      `);
    res.render('client/projects/index', { pageTitle: 'My projects', projects: result.recordset });
  } catch (error) {
    console.error('List projects error:', error);
    renderError(res, 500, 'Unable to load your projects.');
  }
}

async function showNewProject(req, res) {
  try {
    const pool = await getPool();
    const skills = await getSkills(pool);
    res.render('client/projects/new', { pageTitle: 'Post a project', skills, error: null, form: {} });
  } catch (error) {
    console.error('Load new project form error:', error);
    renderError(res, 500, 'Unable to load the project form.');
  }
}

async function createProject(req, res) {
  const project = normalizeProjectForm(req.body);
  const validationError = validateProjectForm(project);
  if (validationError) {
    try {
      const pool = await getPool();
      const skills = await getSkills(pool);
      return res.status(400).render('client/projects/new', { pageTitle: 'Post a project', skills, error: validationError, form: req.body });
    } catch (error) {
      return renderError(res, 500, 'Unable to reload the project form.');
    }
  }

  let transaction;
  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const inserted = await new sql.Request(transaction)
      .input('clientId', sql.Int, req.clientId)
      .input('title', sql.NVarChar(200), project.title)
      .input('description', sql.NVarChar(sql.MAX), project.description || null)
      .input('budget', sql.Decimal(14, 2), project.budget)
      .input('deadline', sql.Date, project.deadline ? new Date(`${project.deadline}T00:00:00.000Z`) : null)
      .query(`
        INSERT INTO dbo.Project (ClientID, Title, Description, Budget, Deadline)
        OUTPUT INSERTED.ProjectID
        VALUES (@clientId, @title, @description, @budget, @deadline);
      `);

    const projectId = inserted.recordset[0].ProjectID;
    await insertProjectDetails(transaction, projectId, project);
    await transaction.commit();
    res.redirect(`/client/projects/${projectId}?created=1`);
  } catch (error) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* ignore rollback failure */ }
    }
    console.error('Create project error:', error);
    const message = error.number === 547
      ? 'One or more selected skills do not exist in the AI_Skill table.'
      : 'Unable to create the project. Check the database connection and form values.';
    try {
      const pool = await getPool();
      const skills = await getSkills(pool);
      res.status(400).render('client/projects/new', { pageTitle: 'Post a project', skills, error: message, form: req.body });
    } catch (_) {
      renderError(res, 500, message);
    }
  }
}

async function showProject(req, res) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return renderError(res, 400, 'Invalid project ID.');

  try {
    const pool = await getPool();
    const projectResult = await pool.request()
      .input('projectId', sql.Int, projectId)
      .input('clientId', sql.Int, req.clientId)
      .query(`
        SELECT ProjectID, ClientID, Title, Description, Budget, Deadline, PostedDate,
               ProjectStatus, ProposalCount
        FROM dbo.Project
        WHERE ProjectID = @projectId AND ClientID = @clientId;
      `);
    const project = projectResult.recordset[0];
    if (!project) return renderError(res, 404, 'Project not found or you do not have permission to view it.');

    const [requirementsResult, skillsResult, proposalCountResult] = await Promise.all([
      pool.request().input('projectId', sql.Int, projectId).query(`
        SELECT RequirementNo, RequirementTitle, Description, Priority
        FROM dbo.Project_Requirement WHERE ProjectID = @projectId ORDER BY RequirementNo;
      `),
      pool.request().input('projectId', sql.Int, projectId).query(`
        SELECT s.SkillID, s.SkillName, c.CategoryName, ps.RequiredLevel, ps.IsMandatory
        FROM dbo.Project_Skill ps
        INNER JOIN dbo.AI_Skill s ON s.SkillID = ps.SkillID
        INNER JOIN dbo.AI_Category c ON c.CategoryID = s.CategoryID
        WHERE ps.ProjectID = @projectId ORDER BY s.SkillName;
      `),
      pool.request().input('projectId', sql.Int, projectId).query(`
        SELECT COUNT(*) AS ProposalTotal,
               SUM(CASE WHEN ProposalStatus = N'Pending' THEN 1 ELSE 0 END) AS PendingTotal
        FROM dbo.Proposal WHERE ProjectID = @projectId;
      `),
    ]);

    res.render('client/projects/show', {
      pageTitle: project.Title,
      project,
      requirements: requirementsResult.recordset,
      skills: skillsResult.recordset,
      proposalStats: proposalCountResult.recordset[0],
      created: req.query.created === '1',
    });
  } catch (error) {
    console.error('Show project error:', error);
    renderError(res, 500, 'Unable to load project details.');
  }
}

async function showEditProject(req, res) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return renderError(res, 400, 'Invalid project ID.');

  try {
    const pool = await getPool();
    const projectResult = await pool.request()
      .input('projectId', sql.Int, projectId)
      .input('clientId', sql.Int, req.clientId)
      .query(`SELECT * FROM dbo.Project WHERE ProjectID = @projectId AND ClientID = @clientId;`);
    const project = projectResult.recordset[0];
    if (!project) return renderError(res, 404, 'Project not found.');
    if (project.ProjectStatus !== 'Open') return renderError(res, 409, 'Only projects with Open status can be edited.');

    const [skills, selectedResult, requirementsResult] = await Promise.all([
      getSkills(pool),
      pool.request().input('projectId', sql.Int, projectId).query('SELECT SkillID FROM dbo.Project_Skill WHERE ProjectID = @projectId;'),
      pool.request().input('projectId', sql.Int, projectId).query('SELECT RequirementTitle, Description, Priority FROM dbo.Project_Requirement WHERE ProjectID = @projectId ORDER BY RequirementNo;'),
    ]);

    res.render('client/projects/edit', {
      pageTitle: 'Edit project', project, skills,
      selectedSkillIds: selectedResult.recordset.map((row) => row.SkillID),
      requirements: requirementsResult.recordset,
      error: null,
    });
  } catch (error) {
    console.error('Load edit project error:', error);
    renderError(res, 500, 'Unable to load the edit form.');
  }
}

async function updateProject(req, res) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return renderError(res, 400, 'Invalid project ID.');
  const project = normalizeProjectForm(req.body);
  const validationError = validateProjectForm(project);
  if (validationError) return renderError(res, 400, validationError);

  let transaction;
  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const ownership = await new sql.Request(transaction)
      .input('projectId', sql.Int, projectId)
      .input('clientId', sql.Int, req.clientId)
      .query(`SELECT ProjectStatus FROM dbo.Project WITH (UPDLOCK, ROWLOCK) WHERE ProjectID = @projectId AND ClientID = @clientId;`);

    if (!ownership.recordset[0]) {
      await transaction.rollback();
      return renderError(res, 404, 'Project not found.');
    }
    if (ownership.recordset[0].ProjectStatus !== 'Open') {
      await transaction.rollback();
      return renderError(res, 409, 'Only open projects can be edited.');
    }

    await new sql.Request(transaction)
      .input('projectId', sql.Int, projectId)
      .input('title', sql.NVarChar(200), project.title)
      .input('description', sql.NVarChar(sql.MAX), project.description || null)
      .input('budget', sql.Decimal(14, 2), project.budget)
      .input('deadline', sql.Date, project.deadline ? new Date(`${project.deadline}T00:00:00.000Z`) : null)
      .query(`
        UPDATE dbo.Project
        SET Title = @title, Description = @description, Budget = @budget, Deadline = @deadline
        WHERE ProjectID = @projectId;
      `);

    await new sql.Request(transaction).input('projectId', sql.Int, projectId)
      .query('DELETE FROM dbo.Project_Requirement WHERE ProjectID = @projectId;');
    await new sql.Request(transaction).input('projectId', sql.Int, projectId)
      .query('DELETE FROM dbo.Project_Skill WHERE ProjectID = @projectId;');

    await insertProjectDetails(transaction, projectId, project);
    await transaction.commit();
    res.redirect(`/client/projects/${projectId}`);
  } catch (error) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* ignore rollback failure */ }
    }
    console.error('Update project error:', error);
    renderError(res, 400, error.number === 547 ? 'A selected AI skill could not be found.' : 'Unable to update the project.');
  }
}

async function cancelProject(req, res) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return renderError(res, 400, 'Invalid project ID.');
  try {
    const pool = await getPool();
    const result = await pool.request()
      .input('projectId', sql.Int, projectId)
      .input('clientId', sql.Int, req.clientId)
      .query(`
        UPDATE dbo.Project
        SET ProjectStatus = N'Cancelled'
        WHERE ProjectID = @projectId AND ClientID = @clientId AND ProjectStatus = N'Open';
        SELECT @@ROWCOUNT AS RowsChanged;
      `);
    if (!result.recordset[0]?.RowsChanged) return renderError(res, 409, 'The project could not be cancelled. It may not exist, may belong to another client, or may no longer be open.');
    res.redirect(`/client/projects/${projectId}`);
  } catch (error) {
    console.error('Cancel project error:', error);
    renderError(res, 500, 'Unable to cancel the project.');
  }
}

async function listProposals(req, res) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return renderError(res, 400, 'Invalid project ID.');
  try {
    const pool = await getPool();
    const projectResult = await pool.request()
      .input('projectId', sql.Int, projectId)
      .input('clientId', sql.Int, req.clientId)
      .query('SELECT ProjectID, Title, ProjectStatus FROM dbo.Project WHERE ProjectID = @projectId AND ClientID = @clientId;');
    const project = projectResult.recordset[0];
    if (!project) return renderError(res, 404, 'Project not found.');

    const proposalsResult = await pool.request()
      .input('projectId', sql.Int, projectId)
      .query(`
        SELECT pr.ProposalID, pr.CoverLetter, pr.BidAmount, pr.EstimatedDays,
               pr.SubmittedDate, pr.ProposalStatus,
               f.FreelancerID, f.FirstName, f.LastName, f.Email, f.Country,
               f.JobTitle, f.PortfolioURL, f.HourlyRate, f.Availability
        FROM dbo.Proposal pr
        INNER JOIN dbo.Freelancer f ON f.FreelancerID = pr.FreelancerID
        WHERE pr.ProjectID = @projectId
        ORDER BY CASE WHEN pr.ProposalStatus = N'Pending' THEN 0 ELSE 1 END,
                 pr.SubmittedDate DESC;
      `);

    res.render('client/projects/proposals', { pageTitle: 'Project proposals', project, proposals: proposalsResult.recordset });
  } catch (error) {
    console.error('List proposals error:', error);
    renderError(res, 500, 'Unable to load proposals.');
  }
}

async function decideProposal(req, res) {
  const proposalId = Number(req.params.proposalId);
  const decision = String(req.body.decision || '').toLowerCase();
  if (!Number.isInteger(proposalId) || proposalId <= 0) return renderError(res, 400, 'Invalid proposal ID.');
  if (!['accept', 'reject'].includes(decision)) return renderError(res, 400, 'Choose accept or reject.');

  let transaction;
  try {
    const pool = await getPool();
    transaction = new sql.Transaction(pool);
    await transaction.begin();

    const result = await new sql.Request(transaction)
      .input('proposalId', sql.Int, proposalId)
      .input('clientId', sql.Int, req.clientId)
      .query(`
        SELECT pr.ProposalID, pr.ProjectID, pr.ProposalStatus, p.ProjectStatus
        FROM dbo.Proposal pr WITH (UPDLOCK, ROWLOCK)
        INNER JOIN dbo.Project p WITH (UPDLOCK, ROWLOCK) ON p.ProjectID = pr.ProjectID
        WHERE pr.ProposalID = @proposalId AND p.ClientID = @clientId;
      `);

    const proposal = result.recordset[0];
    if (!proposal) {
      await transaction.rollback();
      return renderError(res, 404, 'Proposal not found or it does not belong to one of your projects.');
    }
    if (proposal.ProposalStatus !== 'Pending') {
      await transaction.rollback();
      return renderError(res, 409, 'This proposal has already been processed.');
    }

    if (decision === 'reject') {
      await new sql.Request(transaction)
        .input('proposalId', sql.Int, proposalId)
        .query(`UPDATE dbo.Proposal SET ProposalStatus = N'Rejected' WHERE ProposalID = @proposalId AND ProposalStatus = N'Pending';`);
      await transaction.commit();
      return res.redirect(`/client/projects/${proposal.ProjectID}/proposals`);
    }

    if (proposal.ProjectStatus !== 'Open') {
      await transaction.rollback();
      return renderError(res, 409, 'Only proposals for an open project can be accepted.');
    }

    await new sql.Request(transaction)
      .input('proposalId', sql.Int, proposalId)
      .query(`UPDATE dbo.Proposal SET ProposalStatus = N'Accepted' WHERE ProposalID = @proposalId;`);

    // Member 4 may create the assignment from a trigger when ProposalStatus changes.
    // Check first so this route never creates a duplicate Assignment row.
    await new sql.Request(transaction)
      .input('proposalId', sql.Int, proposalId)
      .query(`
        IF NOT EXISTS (
          SELECT 1 FROM dbo.Assignment WITH (UPDLOCK, HOLDLOCK)
          WHERE ProposalID = @proposalId
        )
        BEGIN
          INSERT INTO dbo.Assignment (ProposalID, StartDate, AssignmentStatus)
          VALUES (@proposalId, CONVERT(date, GETDATE()), N'Active');
        END;
      `);

    await new sql.Request(transaction)
      .input('projectId', sql.Int, proposal.ProjectID)
      .input('proposalId', sql.Int, proposalId)
      .query(`
        -- Keep any status already set by a Member 4 trigger; otherwise mark Assigned.
        UPDATE dbo.Project
        SET ProjectStatus = CASE WHEN ProjectStatus = N'Open' THEN N'Assigned' ELSE ProjectStatus END
        WHERE ProjectID = @projectId;

        UPDATE dbo.Proposal SET ProposalStatus = N'Rejected'
        WHERE ProjectID = @projectId AND ProposalID <> @proposalId AND ProposalStatus = N'Pending';
      `);

    await transaction.commit();
    res.redirect(`/client/projects/${proposal.ProjectID}`);
  } catch (error) {
    if (transaction) {
      try { await transaction.rollback(); } catch (_) { /* ignore rollback failure */ }
    }
    console.error('Proposal decision error:', error);
    renderError(res, 400, error.number === 2627 ? 'An assignment already exists for this proposal.' : 'Unable to process the proposal.');
  }
}

async function clientReports(req, res) {
  const allowedStatuses = new Set(['Open', 'Assigned', 'In Progress', 'Completed', 'Cancelled']);
  const status = allowedStatuses.has(String(req.query.status || '')) ? String(req.query.status) : null;
  const fromDate = parseOptionalDate(req.query.fromDate);
  const toDate = parseOptionalDate(req.query.toDate);
  if (fromDate === undefined || toDate === undefined || (fromDate && toDate && fromDate > toDate)) {
    return renderError(res, 400, 'Enter valid report dates. The start date must not be later than the end date.');
  }

  try {
    const pool = await getPool();
    const [summaryResult, paymentsResult, reportResult] = await Promise.all([
      pool.request()
        .input('clientId', sql.Int, req.clientId)
        .query(`
          SELECT ClientID, ClientType, Email, Country, ClientStatus,
                 ContactPerson, Industry, Occupation,
                 TotalProjects, OpenProjects, ActiveProjects, CompletedProjects,
                 TotalBudget, TotalPaid
          FROM dbo.vw_M5_ClientProjectSummary
          WHERE ClientID = @clientId;
        `),
      pool.request()
        .input('clientId', sql.Int, req.clientId)
        .query(`
          SELECT AssignmentID, ProjectID, ProjectTitle, ProjectStatus,
                 AssignmentStatus, ClientID, ClientEmail, FreelancerID,
                 FreelancerName, AgreedAmount, CompletedPayments,
                 PendingPayments, PlatformFees, NetToFreelancer,
                 OutstandingAmount, PaymentProgress
          FROM dbo.vw_M5_ProjectPaymentSummary
          WHERE ClientID = @clientId
          ORDER BY ProjectID DESC, AssignmentID DESC;
        `),
      pool.request()
        .input('ClientID', sql.Int, req.clientId)
        .input('ProjectStatus', sql.NVarChar(40), status)
        .input('FromDate', sql.Date, fromDate ? new Date(`${fromDate}T00:00:00.000Z`) : null)
        .input('ToDate', sql.Date, toDate ? new Date(`${toDate}T00:00:00.000Z`) : null)
        .execute('dbo.usp_M5_GetProjectReport'),
    ]);

    res.render('client/reports', {
      pageTitle: 'Project and payment reports',
      summary: summaryResult.recordset[0] || null,
      payments: paymentsResult.recordset,
      projects: reportResult.recordsets?.[0] || [],
      status, fromDate: fromDate || '', toDate: toDate || '',
      statusSummary: reportResult.recordsets?.[1] || [],
    });
  } catch (error) {
    console.error('Client reports error:', error);
    renderError(res, 500, 'Unable to load reports. Confirm that Member 5 views and stored procedures have been created, and that Member 4 UDF dependencies are installed.');
  }
}

async function projectMatches(req, res) {
  const projectId = Number(req.params.projectId);
  if (!Number.isInteger(projectId) || projectId <= 0) return renderError(res, 400, 'Invalid project ID.');

  try {
    const pool = await getPool();
    const projectResult = await pool.request()
      .input('projectId', sql.Int, projectId)
      .input('clientId', sql.Int, req.clientId)
      .query(`
        SELECT ProjectID, Title, ProjectStatus
        FROM dbo.Project
        WHERE ProjectID = @projectId AND ClientID = @clientId;
      `);
    const project = projectResult.recordset[0];
    if (!project) return renderError(res, 404, 'Project not found.');

    const skillsResult = await pool.request()
      .input('projectId', sql.Int, projectId)
      .query('SELECT COUNT(*) AS SkillCount FROM dbo.Project_Skill WHERE ProjectID = @projectId;');

    if (!skillsResult.recordset[0]?.SkillCount) {
      return res.render('client/projects/matches', {
        pageTitle: 'Freelancer skill matches', project, matches: [],
        notice: 'This project has no required AI skills. Add required skills to use skill-based matching.',
      });
    }

    const result = await pool.request()
      .input('ProjectID', sql.Int, projectId)
      .input('OnlyActive', sql.Bit, true)
      .execute('dbo.usp_M5_FindFreelancersForProject');

    res.render('client/projects/matches', {
      pageTitle: 'Freelancer skill matches', project,
      matches: result.recordset || [], notice: null,
    });
  } catch (error) {
    console.error('Project freelancer matching error:', error);
    renderError(res, 500, 'Unable to find matching freelancers. Confirm that dbo.usp_M5_FindFreelancersForProject and Member 4 rating function are installed.');
  }
}

module.exports = {
  dashboard,
  showProfile,
  updateProfile,
  listProjects,
  showNewProject,
  createProject,
  showProject,
  showEditProject,
  updateProject,
  cancelProject,
  listProposals,
  decideProposal,
  clientReports,
  projectMatches,
};
