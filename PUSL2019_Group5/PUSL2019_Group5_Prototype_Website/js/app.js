/*
  AI Freelance - browser-only coursework prototype.
  Data is stored in localStorage. No server, Node.js, SQL or external API is used.
  Do not use real passwords or sensitive information in this demonstration.
*/
(() => {
  'use strict';

  const DB_KEY = 'aifp_prototype_data_v1';
  const SESSION_KEY = 'aifp_prototype_session_v1';
  const SKILLS = [
    'Machine Learning', 'Deep Learning', 'Natural Language Processing',
    'Computer Vision', 'Generative AI', 'Data Analytics', 'Python',
    'Data Engineering', 'Robotics', 'AI Automation'
  ];

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const money = value => value === null || value === '' || Number.isNaN(Number(value)) ? 'Not specified' : `LKR ${Number(value).toLocaleString('en-US', {maximumFractionDigits:2})}`;
  const dateText = value => value ? new Date(`${value}T00:00:00`).toLocaleDateString(undefined,{year:'numeric',month:'short',day:'numeric'}) : 'No deadline';
  const initials = name => String(name || 'User').trim().split(/\s+/).slice(0,2).map(x=>x[0]?.toUpperCase() || '').join('') || 'U';
  const uid = prefix => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2,7)}`;
  const today = () => new Date().toISOString().slice(0,10);

  function seedData() {
    const clientId = 'demo_client';
    const freelancerId = 'demo_freelancer';
    return {
      users: [
        {id:clientId,role:'client',email:'client@demo.test',password:'Demo1234',displayName:'Maya Perera',firstName:'Maya',lastName:'Perera',phone:'077 123 4567',country:'Sri Lanka',clientType:'Organization',industry:'Technology',contactPerson:'Maya Perera',createdAt:new Date().toISOString()},
        {id:freelancerId,role:'freelancer',email:'freelancer@demo.test',password:'Demo1234',firstName:'Alex',lastName:'Fernando',displayName:'Alex Fernando',phone:'071 555 0101',country:'Sri Lanka',jobTitle:'Machine Learning Engineer',portfolio:'',hourlyRate:4500,availability:'Available',skills:['Machine Learning','Python','Data Analytics'],services:['Predictive modelling','Data analysis'],createdAt:new Date().toISOString()}
      ],
      projects: [
        {id:'demo_project_1',clientId,title:'Customer Churn Prediction Model',description:'Develop a machine learning model to identify customers who are likely to stop using a subscription service. The project includes exploratory analysis, model evaluation and a short handover report.',budget:85000,deadline:'2027-01-20',skills:['Machine Learning','Python','Data Analytics'],requirements:[{title:'Data preparation',description:'Review and prepare the supplied customer dataset.',priority:'High'},{title:'Model evaluation',description:'Compare suitable models and explain performance.',priority:'Medium'}],status:'Open',postedAt:new Date().toISOString()},
        {id:'demo_project_2',clientId,title:'AI Customer Support Assistant',description:'Create a prototype assistant that can answer frequently asked customer questions using a small knowledge base.',budget:120000,deadline:'2027-02-10',skills:['Generative AI','Natural Language Processing','Python'],requirements:[{title:'Question answering',description:'Build a simple retrieval-based question answering flow.',priority:'High'}],status:'Open',postedAt:new Date().toISOString()}
      ],
      proposals: [],
      assignments: []
    };
  }

  function loadData() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.projects)) return parsed;
      }
      const data = seedData();
      localStorage.setItem(DB_KEY, JSON.stringify(data));
      return data;
    } catch (error) {
      // Most browsers permit localStorage on file://. If it is blocked, use a
      // temporary in-memory store so the prototype can still be demonstrated.
      console.warn('Browser storage is unavailable; changes will last only until this tab closes.', error);
      return seedData();
    }
  }

  let data = loadData();
  let memorySession = null;
  function saveData() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(data)); }
    catch (error) { toast('Browser storage is unavailable. Changes may not be saved after closing this tab.'); }
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') || memorySession; }
    catch { return memorySession; }
  }
  function setSession(user) {
    const session = {userId:user.id,role:user.role};
    memorySession = session;
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch { /* memory fallback */ }
  }
  function clearSession() {
    memorySession = null;
    try { localStorage.removeItem(SESSION_KEY); } catch { /* memory fallback */ }
  }
  function currentUser() {
    const session = getSession();
    return session ? data.users.find(user => user.id === session.userId && user.role === session.role) || null : null;
  }
  function userName(user) { return user?.displayName || [user?.firstName,user?.lastName].filter(Boolean).join(' ') || 'User'; }
  function clientProjects(userId) { return data.projects.filter(project => project.clientId === userId); }
  function projectProposals(projectId) { return data.proposals.filter(proposal => proposal.projectId === projectId); }
  function freelancerById(id) { return data.users.find(user => user.id === id && user.role === 'freelancer'); }
  function clientById(id) { return data.users.find(user => user.id === id && user.role === 'client'); }

  const app = $('#app');
  function toast(message) {
    const old = $('.toast'); if (old) old.remove();
    const node = document.createElement('div'); node.className='toast'; node.textContent=message;
    document.body.appendChild(node); setTimeout(()=>node.remove(),2800);
  }
  function go(route) { location.hash = route.startsWith('#') ? route : `#${route}`; }
  function currentRoute() { return decodeURIComponent(location.hash.replace(/^#/,'')) || 'home'; }
  function statusClass(status) { return String(status||'').toLowerCase().replace(/\s+/g,'-'); }
  function statusPill(status) { return `<span class="status ${statusClass(status)}">${esc(status)}</span>`; }
  function tagList(skills) { return (skills||[]).map(skill=>`<span class="tag">${esc(skill)}</span>`).join('') || '<span class="muted">No skills specified</span>'; }

  function header(user = null) {
    return `<header class="topbar"><a class="brand" href="#home"><span class="brand-icon">✦</span><span>AI Freelance<small>Projects & Services Marketplace</small></span></a><div class="top-actions">${user ? `<span class="user-chip">${esc(userName(user))} · ${user.role==='client'?'Client':'Freelancer'}</span><button class="btn ghost small" data-action="logout">Log out</button>` : `<a class="home-link" href="#home">Platform home</a>`}</div></header>`;
  }

  function homeView() {
    const freelancerCount = data.users.filter(x=>x.role==='freelancer').length;
    const clientCount = data.users.filter(x=>x.role==='client').length;
    const projectCount = data.projects.filter(x=>x.status==='Open').length;
    return `<div class="shell">${header()}<main class="landing"><section class="hero"><div><span class="eyebrow">AI TALENT · REAL PROJECTS</span><h1>Bring AI ideas<br>to life.</h1><p>Connect organisations with AI professionals. Post projects, showcase your expertise, submit proposals and move ideas forward in one place.</p><div class="hero-actions"><a class="btn" href="#client/register">Post a project <span>→</span></a><a class="btn secondary" href="#freelancer/register">Explore as a freelancer</a></div></div><aside class="hero-panel"><div class="panel-label">A connected AI marketplace</div><div class="panel-title">The right people for ambitious AI projects.</div><div class="mini-stat-grid"><div class="mini-stat"><strong>${freelancerCount}</strong><span>Freelancers</span></div><div class="mini-stat"><strong>${clientCount}</strong><span>Clients</span></div><div class="mini-stat"><strong>${projectCount}</strong><span>Open projects</span></div><div class="mini-stat"><strong>${SKILLS.length}</strong><span>AI skill areas</span></div></div><div class="floating-note">✦ Ideas → Impact</div></aside></section><div class="role-heading"><h2>Choose your workspace</h2><p>One platform, two ways to work together.</p></div><section class="role-grid"><article class="role-card"><div class="role-icon">✦</div><h3>I'm a Freelancer</h3><p>Create a professional profile, add your AI skills, browse available projects and send proposals to clients.</p><div class="role-actions"><a class="btn" href="#freelancer/register">Create freelancer account</a><a class="text-link" href="#freelancer/login">Freelancer login →</a></div></article><article class="role-card client"><div class="role-icon">⌂</div><h3>I'm a Client</h3><p>Publish AI projects, define the skills you need, compare proposals and choose a suitable freelancer.</p><div class="role-actions"><a class="btn" href="#client/register">Create client account</a><a class="text-link" href="#client/login">Client login →</a></div></article></section><section class="features"><div class="feature"><b>01 · Discover</b><span>Browse projects and find people with relevant AI skills.</span></div><div class="feature"><b>02 · Collaborate</b><span>Share project details, submit proposals and make a selection.</span></div><div class="feature"><b>03 · Track</b><span>Follow project status and keep proposal activity organised.</span></div></section><div class="notice"><b>Prototype demonstration:</b> This version works entirely in your browser. Demo accounts and new registrations are stored locally on this device/browser. It is not a shared production service.</div></main><footer class="footer">PUSL2019 · Information Management & Retrieval · Group 5</footer></div>`;
  }

  function authView(role, mode) {
    const isClient = role==='client'; const isRegister = mode==='register';
    const roleText = isClient?'Client':'Freelancer';
    const title = isRegister?`Create your ${roleText.toLowerCase()} account`:`Welcome back, ${roleText.toLowerCase()}`;
    const aside = isClient ? 'Publish your AI projects, review proposals and find the right skills for your organisation.' : 'Showcase your AI expertise, discover interesting projects and build your professional profile.';
    let fields = '';
    if (isRegister && !isClient) fields = `<div class="form-grid"><div class="field"><label for="firstName">First name *</label><input id="firstName" name="firstName" required autocomplete="given-name"></div><div class="field"><label for="lastName">Last name *</label><input id="lastName" name="lastName" required autocomplete="family-name"></div><div class="field"><label for="phone">Phone</label><input id="phone" name="phone" autocomplete="tel"></div><div class="field"><label for="country">Country</label><input id="country" name="country" value="Sri Lanka"></div><div class="field full"><label for="jobTitle">Professional title</label><input id="jobTitle" name="jobTitle" placeholder="e.g. Machine Learning Engineer"></div></div>`;
    if (isRegister && isClient) fields = `<div class="form-grid"><div class="field full"><label for="displayName">Name / organisation *</label><input id="displayName" name="displayName" required placeholder="Your name or organisation"></div><div class="field"><label for="clientType">Account type</label><select id="clientType"><option>Individual</option><option selected>Organization</option></select></div><div class="field"><label for="phone">Phone</label><input id="phone" name="phone"></div><div class="field"><label for="country">Country</label><input id="country" name="country" value="Sri Lanka"></div><div class="field"><label for="industry">Industry</label><input id="industry" name="industry" placeholder="e.g. Technology"></div><div class="field full"><label for="contactPerson">Contact person</label><input id="contactPerson" name="contactPerson"></div></div>`;
    return `<div class="shell">${header()}<main class="auth-wrap"><section class="auth-aside"><span class="eyebrow">${roleText.toUpperCase()} WORKSPACE</span><h1>${isRegister?'Start building':'Good to see you'}<br><span style="color:var(--green)">${isRegister?'with AI.':'again.'}</span></h1><p>${aside}</p><a class="home-link" href="#home">← Back to platform home</a></section><section class="auth-card"><h2>${title}</h2><p class="muted">${isRegister?'Fill in your details to get started.':'Sign in to continue to your workspace.'}</p><form id="authForm">${fields}<div class="field"><label for="email">Email address *</label><input id="email" type="email" required autocomplete="email" placeholder="you@example.com"></div><div class="field"><label for="password">Password *</label><input id="password" type="password" required minlength="${isRegister?8:1}" autocomplete="${isRegister?'new-password':'current-password'}" placeholder="${isRegister?'At least 8 characters':'Your password'}"></div>${isRegister?`<div class="field"><label for="confirmPassword">Confirm password *</label><input id="confirmPassword" type="password" required minlength="8" autocomplete="new-password"></div>`:''}<button class="btn" style="width:100%;margin-top:5px" type="submit">${isRegister?'Create account':'Login'} <span>→</span></button><div id="authMessage" aria-live="polite"></div></form><div class="auth-foot">${isRegister?'Already registered?':"Don't have an account?"} <a href="#${role}/${isRegister?'login':'register'}">${isRegister?'Login':'Register'}</a><br><span>Looking for the ${isClient?'freelancer':'client'} workspace? <a href="#${isClient?'freelancer':'client'}/${mode}">${isClient?'Freelancer':'Client'} ${isRegister?'registration':'login'}</a></span></div><div class="auth-demo"><b>Demo account</b><br>Email: <span>${isClient?'client@demo.test':'freelancer@demo.test'}</span><br>Password: <span>Demo1234</span><br><button class="btn secondary small" type="button" data-action="fill-demo" data-role="${role}">Use demo login</button></div></section></main><footer class="footer">Prototype mode · Demo information is stored in this browser only.</footer></div>`;
  }

  function navLink(route, label, symbol, active) { return `<a class="side-link ${active===route?'active':''}" href="#${route}"><span class="nav-symbol">${symbol}</span>${label}</a>`; }
  function shell(role, active, content) {
    const user = currentUser();
    const nav = role==='client' ? [
      navLink('client/dashboard','Dashboard','▦',active),navLink('client/profile','My profile','○',active),navLink('client/create-project','Post a project','＋',active),navLink('client/projects','My projects','▤',active),navLink('client/proposals','Proposals','✉',active),navLink('client/matches','Find freelancers','⌕',active),navLink('client/reports','Reports','▥',active)
    ].join('') : [
      navLink('freelancer/dashboard','Dashboard','▦',active),navLink('freelancer/profile','My profile','○',active),navLink('freelancer/skills','My skills','✦',active),navLink('freelancer/projects','Find projects','⌕',active),navLink('freelancer/proposals','My proposals','✉',active)
    ].join('');
    return `<div class="shell">${header(user)}<div class="layout"><aside class="sidebar"><div class="side-label">${role==='client'?'Client workspace':'Freelancer workspace'}</div>${nav}<div class="side-label" style="margin-top:25px">Switch workspace</div><a class="side-link" href="#${role==='client'?'freelancer':'client'}/login"><span class="nav-symbol">⇄</span>${role==='client'?'Freelancer':'Client'} login</a><a class="side-link" href="#home"><span class="nav-symbol">⌂</span>Platform home</a></aside><main class="workspace">${content}</main></div><footer class="footer">AI Freelance · Browser prototype · Data stored locally</footer></div>`;
  }

  function pageHead(title, description, action='') { return `<div class="page-head"><div><h1>${title}</h1><p>${description}</p></div>${action}</div>`; }
  function stat(label,value,note='') { return `<div class="stat-card"><span>${label}</span><strong>${value}</strong>${note?`<small class="metric-note">${note}</small>`:''}</div>`; }
  function empty(title,body,action='') { return `<div class="empty"><strong>${title}</strong>${body?`<div>${body}</div>`:''}${action?`<div style="margin-top:15px">${action}</div>`:''}</div>`; }

  function freelancerDashboard() {
    const user=currentUser(); const myProposals=data.proposals.filter(p=>p.freelancerId===user.id); const openProjects=data.projects.filter(p=>p.status==='Open'); const accepted=myProposals.filter(p=>p.status==='Accepted').length;
    const cards=openProjects.slice(0,3).map(projectCard).join('');
    const content=`${pageHead(`Welcome, ${esc(user.firstName||userName(user).split(' ')[0])}`, 'Here is an overview of your freelancer workspace.', '<a class="btn" href="#freelancer/projects">Browse projects →</a>')}<div class="stats-grid">${stat('Open projects',openProjects.length)}${stat('My proposals',myProposals.length)}${stat('Accepted proposals',accepted)}${stat('Skills listed',(user.skills||[]).length)}</div><div class="section-row"><h2>Recently posted projects</h2><a class="text-link" href="#freelancer/projects">View all →</a></div>${cards?`<div class="project-grid">${cards}</div>`:empty('No open projects yet','Check again later for new opportunities.')}`;
    return shell('freelancer','freelancer/dashboard',content);
  }

  function projectCard(project) {
    const client=clientById(project.clientId);
    return `<article class="project-card"><div style="display:flex;justify-content:space-between;gap:10px;align-items:flex-start"><div><h3>${esc(project.title)}</h3><small class="muted">Posted by ${esc(client?userName(client):'Client')}</small></div>${statusPill(project.status)}</div><p>${esc(project.description||'No additional description provided.').slice(0,230)}${(project.description||'').length>230?'…':''}</p><div class="project-meta"><span>◈ ${money(project.budget)}</span><span>◷ ${dateText(project.deadline)}</span></div><div class="tag-row">${tagList(project.skills)}</div><div class="card-actions"><button class="btn small" data-action="open-proposal" data-id="${esc(project.id)}">Submit proposal</button></div></article>`;
  }

  function freelancerProjects() {
    const open=data.projects.filter(p=>p.status==='Open');
    const content=`${pageHead('Find AI projects','Explore opportunities posted by clients.')}
      <div class="filter-row"><input class="search-input" id="projectSearch" placeholder="Search projects or descriptions…"><select class="search-input" id="projectSkill" style="max-width:230px"><option value="">All skill areas</option>${SKILLS.map(x=>`<option>${esc(x)}</option>`).join('')}</select></div>
      <div id="browseProjects" class="project-grid">${open.length?open.map(projectCard).join(''):empty('No open projects','Clients have not posted any open projects yet.')}</div>`;
    return shell('freelancer','freelancer/projects',content);
  }

  function freelancerProposals() {
    const user=currentUser(); const proposals=data.proposals.filter(p=>p.freelancerId===user.id).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const rows=proposals.map(p=>{const project=data.projects.find(x=>x.id===p.projectId);return `<tr><td><b>${esc(project?.title||'Project removed')}</b><small>${project?esc(userName(clientById(project.clientId))):''}</small></td><td>${money(p.bidAmount)}</td><td>${p.estimatedDays} days</td><td>${statusPill(p.status)}</td><td>${new Date(p.createdAt).toLocaleDateString()}</td></tr>`}).join('');
    const content=`${pageHead('My proposals','Track the proposals you have submitted.')}${rows?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Project</th><th>Your bid</th><th>Duration</th><th>Status</th><th>Submitted</th></tr></thead><tbody>${rows}</tbody></table></div>`:empty('No proposals submitted yet','Browse open projects and send your first proposal.','<a class="btn" href="#freelancer/projects">Find projects</a>')}`;
    return shell('freelancer','freelancer/proposals',content);
  }

  function freelancerProfile() {
    const user=currentUser();
    const content=`${pageHead('My profile','Keep your professional details up to date.')}<section class="card"><div class="profile-head"><div class="avatar">${esc(initials(userName(user)))}</div><div><h2>${esc(userName(user))}</h2><span class="muted">${esc(user.jobTitle||'AI Freelancer')}</span></div></div><form id="freelancerProfileForm"><div class="form-grid"><div class="field"><label>First name</label><input name="firstName" required value="${esc(user.firstName||'')}"></div><div class="field"><label>Last name</label><input name="lastName" required value="${esc(user.lastName||'')}"></div><div class="field"><label>Email</label><input value="${esc(user.email)}" disabled></div><div class="field"><label>Phone</label><input name="phone" value="${esc(user.phone||'')}"></div><div class="field"><label>Country</label><input name="country" value="${esc(user.country||'')}"></div><div class="field"><label>Professional title</label><input name="jobTitle" value="${esc(user.jobTitle||'')}"></div><div class="field"><label>Hourly rate (LKR)</label><input name="hourlyRate" type="number" min="0" step="100" value="${esc(user.hourlyRate??'')}"></div><div class="field"><label>Availability</label><select name="availability"><option ${user.availability==='Available'?'selected':''}>Available</option><option ${user.availability==='Busy'?'selected':''}>Busy</option><option ${user.availability==='Unavailable'?'selected':''}>Unavailable</option></select></div><div class="field full"><label>Portfolio URL</label><input name="portfolio" type="url" placeholder="https://…" value="${esc(user.portfolio||'')}"></div></div><button class="btn" type="submit">Save profile</button></form></section>`;
    return shell('freelancer','freelancer/profile',content);
  }

  function freelancerSkills() {
    const user=currentUser(); const chosen=user.skills||[];
    const content=`${pageHead('My AI skills','Select the areas you can work in. Clients use these skills to find suitable freelancers.')}<section class="card"><form id="skillsForm"><div class="skill-list">${SKILLS.map(skill=>`<label class="skill-option"><input type="checkbox" name="skills" value="${esc(skill)}" ${chosen.includes(skill)?'checked':''}>${esc(skill)}</label>`).join('')}</div><hr class="subtle-line"><div class="field"><label>Services you offer (comma separated)</label><input name="services" value="${esc((user.services||[]).join(', '))}" placeholder="e.g. Predictive modelling, AI chatbot development"></div><button class="btn" type="submit">Save skills and services</button></form></section>`;
    return shell('freelancer','freelancer/skills',content);
  }

  function clientDashboard() {
    const user=currentUser(); const projects=clientProjects(user.id); const proposals=data.proposals.filter(p=>projects.some(x=>x.id===p.projectId));
    const counts={open:projects.filter(p=>p.status==='Open').length,active:projects.filter(p=>p.status==='Assigned'||p.status==='In Progress').length};
    const recent=projects.slice().sort((a,b)=>b.postedAt.localeCompare(a.postedAt)).slice(0,5);
    const rows=recent.map(p=>`<tr><td><b>${esc(p.title)}</b><small>${tagList(p.skills)}</small></td><td>${money(p.budget)}</td><td>${dateText(p.deadline)}</td><td>${statusPill(p.status)}</td><td>${projectProposals(p.id).length}</td><td><a class="text-link" href="#client/proposals?projectId=${encodeURIComponent(p.id)}">View</a></td></tr>`).join('');
    const content=`${pageHead(`Welcome, ${esc(userName(user))}`,'Manage your projects and find AI talent.','<a class="btn" href="#client/create-project">＋ Post a project</a>')}<div class="stats-grid">${stat('Total projects',projects.length)}${stat('Open projects',counts.open)}${stat('Active projects',counts.active)}${stat('Total proposals',proposals.length)}</div><div class="section-row"><h2>Recent projects</h2><a class="text-link" href="#client/projects">Manage all →</a></div>${rows?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Project</th><th>Budget</th><th>Deadline</th><th>Status</th><th>Proposals</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`:empty('No projects posted yet','Create your first AI project to start receiving proposals.','<a class="btn" href="#client/create-project">Post a project</a>')}`;
    return shell('client','client/dashboard',content);
  }

  function projectForm(project=null) {
    const isEdit=Boolean(project);
    const requirements=project?.requirements?.length?project.requirements:[{title:'',description:'',priority:'Medium'}];
    const content=`${pageHead(isEdit?'Edit project':'Post an AI project',isEdit?'Update the project details and required skills.':'Describe the work and skills you need from a freelancer.')}<section class="card"><form id="projectForm" data-project-id="${esc(project?.id||'')}"><div class="field"><label>Project title *</label><input name="title" maxlength="200" required value="${esc(project?.title||'')}" placeholder="e.g. Develop an AI-powered recommendation system"></div><div class="field"><label>Project description *</label><textarea name="description" required placeholder="Describe the problem, expected outcome and project scope…">${esc(project?.description||'')}</textarea></div><div class="form-grid"><div class="field"><label>Budget (LKR)</label><input name="budget" type="number" min="0" step="100" value="${esc(project?.budget??'')}" placeholder="e.g. 75000"></div><div class="field"><label>Deadline</label><input name="deadline" type="date" min="${today()}" value="${esc(project?.deadline||'')}"></div></div><hr class="subtle-line"><h3>Required AI skills</h3><p class="muted">Select the skills that are important for this project.</p><div class="skill-list">${SKILLS.map(skill=>`<label class="skill-option"><input type="checkbox" name="skills" value="${esc(skill)}" ${(project?.skills||[]).includes(skill)?'checked':''}>${esc(skill)}</label>`).join('')}</div><hr class="subtle-line"><div class="section-row"><div><h3>Project requirements</h3><span class="muted">Optional task or deliverable breakdown.</span></div><button type="button" class="btn secondary small" id="addRequirement">＋ Add requirement</button></div><div id="requirements">${requirements.map(requirementRow).join('')}</div><div id="projectMessage"></div><button class="btn" type="submit">${isEdit?'Save changes':'Publish project'}</button> <a class="btn ghost" href="#client/projects">Cancel</a></form></section>`;
    return shell('client','client/create-project',content);
  }
  function requirementRow(item={}) { return `<div class="requirement-item"><div class="field"><label>Requirement title</label><input class="req-title" value="${esc(item.title||'')}" placeholder="e.g. Prepare the dataset"></div><div class="field"><label>Description</label><input class="req-description" value="${esc(item.description||'')}" placeholder="Expected output"></div><div class="field"><label>Priority</label><select class="req-priority"><option ${item.priority==='High'?'selected':''}>High</option><option ${(!item.priority||item.priority==='Medium')?'selected':''}>Medium</option><option ${item.priority==='Low'?'selected':''}>Low</option></select></div><button type="button" class="icon-btn" data-action="remove-requirement" title="Remove requirement">×</button></div>`; }

  function clientProjectsView() {
    const user=currentUser(); const projects=clientProjects(user.id).slice().sort((a,b)=>b.postedAt.localeCompare(a.postedAt));
    const rows=projects.map(p=>`<tr><td><b>${esc(p.title)}</b><small>${tagList(p.skills)}</small></td><td>${money(p.budget)}</td><td>${dateText(p.deadline)}</td><td>${statusPill(p.status)}</td><td>${projectProposals(p.id).length}</td><td><div class="card-actions"><a class="btn small secondary" href="#client/proposals?projectId=${encodeURIComponent(p.id)}">Proposals</a><a class="btn small ghost" href="#client/matches?projectId=${encodeURIComponent(p.id)}">Matches</a>${p.status==='Open'?`<a class="btn small ghost" href="#client/project/${encodeURIComponent(p.id)}/edit">Edit</a><button class="btn small danger" data-action="close-project" data-id="${esc(p.id)}">Close</button>`:''}</div></td></tr>`).join('');
    const content=`${pageHead('My projects','Review and manage projects you have posted.','<a class="btn" href="#client/create-project">＋ Post a project</a>')}${rows?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Project</th><th>Budget</th><th>Deadline</th><th>Status</th><th>Proposals</th><th>Actions</th></tr></thead><tbody>${rows}</tbody></table></div>`:empty('No projects yet','Your projects will appear here once you publish them.','<a class="btn" href="#client/create-project">Create a project</a>')}`;
    return shell('client','client/projects',content);
  }

  function clientProposalsView(projectFilter=null) {
    const user=currentUser(); const projects=clientProjects(user.id); let proposals=data.proposals.filter(p=>projects.some(project=>project.id===p.projectId));
    if(projectFilter) proposals=proposals.filter(p=>p.projectId===projectFilter);
    proposals.sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
    const rows=proposals.map(p=>{const project=data.projects.find(x=>x.id===p.projectId);const freelancer=freelancerById(p.freelancerId);return `<tr><td><b>${esc(project?.title||'Project')}</b><small>${esc(p.projectId)}</small></td><td><b>${esc(freelancer?userName(freelancer):'Freelancer')}</b><small>${esc(freelancer?.email||'')}</small></td><td>${esc(p.coverLetter||'No cover letter')}</td><td>${money(p.bidAmount)}</td><td>${p.estimatedDays} days</td><td>${statusPill(p.status)}${p.status==='Pending'&&project?.status==='Open'?`<div class="card-actions" style="margin-top:8px"><button class="btn small" data-action="proposal-decision" data-decision="Accepted" data-id="${esc(p.id)}">Accept</button><button class="btn small danger" data-action="proposal-decision" data-decision="Rejected" data-id="${esc(p.id)}">Reject</button></div>`:''}</td></tr>`}).join('');
    const title=projectFilter?'Project proposals':'Freelancer proposals';
    const content=`${pageHead(title,'Review bids and select the freelancer for your project.', '<a class="btn secondary" href="#client/projects">My projects</a>')}${rows?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Project</th><th>Freelancer</th><th>Cover letter</th><th>Bid</th><th>Duration</th><th>Decision</th></tr></thead><tbody>${rows}</tbody></table></div>`:empty('No proposals yet','When freelancers submit proposals, they will appear here.')}`;
    return shell('client','client/proposals',content);
  }

  function clientMatchesView(projectId) {
    const user=currentUser(); const project=clientProjects(user.id).find(p=>p.id===projectId);
    if(!project) return shell('client','client/matches',`${pageHead('Freelancer skill matches','Choose a project to find suitable talent.')}${empty('Select one of your projects','Open My Projects and choose Find matches.')}`);
    const matches=data.users.filter(u=>u.role==='freelancer').map(f=>({f,matched:(f.skills||[]).filter(skill=>(project.skills||[]).includes(skill))})).filter(x=>x.matched.length>0).sort((a,b)=>b.matched.length-a.matched.length);
    const rows=matches.map(({f,matched})=>`<tr><td><b>${esc(userName(f))}</b><small>${esc(f.email)}</small></td><td>${esc(f.jobTitle||'AI Freelancer')}</td><td>${esc(f.country||'—')}</td><td>${matched.length} / ${(project.skills||[]).length}<small>${tagList(matched)}</small></td><td>${f.hourlyRate?money(f.hourlyRate):'Not specified'}</td><td>${esc(f.availability||'Available')}</td></tr>`).join('');
    const content=`${pageHead('Freelancer skill matches',`People whose skills match “${esc(project.title)}”.`,'<a class="btn secondary" href="#client/projects">Back to projects</a>')}${rows?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Freelancer</th><th>Title</th><th>Country</th><th>Matched skills</th><th>Hourly rate</th><th>Availability</th></tr></thead><tbody>${rows}</tbody></table></div>`:empty('No matches found','Freelancers can add their skills in their profile to appear in this list.')}`;
    return shell('client','client/matches',content);
  }

  function clientProfile() {
    const user=currentUser();
    const content=`${pageHead('Client profile','Manage your contact and organisation information.')}<section class="card"><div class="profile-head"><div class="avatar">${esc(initials(userName(user)))}</div><div><h2>${esc(userName(user))}</h2><span class="muted">${esc(user.clientType||'Client')} account</span></div></div><form id="clientProfileForm"><div class="form-grid"><div class="field full"><label>Name / organisation</label><input name="displayName" required value="${esc(user.displayName||'')}"></div><div class="field"><label>Email</label><input disabled value="${esc(user.email)}"></div><div class="field"><label>Phone</label><input name="phone" value="${esc(user.phone||'')}"></div><div class="field"><label>Account type</label><select name="clientType"><option ${user.clientType==='Individual'?'selected':''}>Individual</option><option ${user.clientType!=='Individual'?'selected':''}>Organization</option></select></div><div class="field"><label>Country</label><input name="country" value="${esc(user.country||'')}"></div><div class="field"><label>Industry</label><input name="industry" value="${esc(user.industry||'')}"></div><div class="field"><label>Contact person</label><input name="contactPerson" value="${esc(user.contactPerson||'')}"></div></div><button class="btn" type="submit">Save profile</button></form></section>`;
    return shell('client','client/profile',content);
  }

  function clientReports() {
    const projects=clientProjects(currentUser().id); const proposals=data.proposals.filter(p=>projects.some(x=>x.id===p.projectId)); const totalBudget=projects.reduce((sum,p)=>sum+Number(p.budget||0),0);
    const statuses=['Open','Assigned','In Progress','Completed','Closed'];
    const rows=statuses.map(status=>{const subset=projects.filter(p=>p.status===status);return subset.length?`<tr><td>${statusPill(status)}</td><td>${subset.length}</td><td>${money(subset.reduce((s,p)=>s+Number(p.budget||0),0))}</td></tr>`:''}).filter(Boolean).join('');
    const content=`${pageHead('Project reports','A quick overview of your project activity.')}<div class="stats-grid">${stat('Total projects',projects.length)}${stat('Total proposals',proposals.length)}${stat('Total proposed budget',money(totalBudget))}${stat('Accepted proposals',proposals.filter(p=>p.status==='Accepted').length)}</div><section class="card"><h2>Projects by status</h2>${rows?`<div class="table-wrap"><table class="data-table"><thead><tr><th>Status</th><th>Projects</th><th>Combined budget</th></tr></thead><tbody>${rows}</tbody></table></div>`:empty('No reporting data','Post a project to start building your report.')}</section><div class="notice">This is a prototype summary calculated from the demonstration data in this browser. It does not represent real payments or financial transactions.</div>`;
    return shell('client','client/reports',content);
  }

  function showProposalModal(projectId) {
    const project=data.projects.find(p=>p.id===projectId && p.status==='Open');
    if(!project) return toast('This project is no longer open.');
    const user=currentUser();
    if(data.proposals.some(p=>p.projectId===projectId&&p.freelancerId===user.id)) return toast('You have already submitted a proposal for this project.');
    const backdrop=document.createElement('div'); backdrop.className='modal-backdrop'; backdrop.innerHTML=`<section class="modal"><div class="modal-head"><h2>Submit proposal</h2><button class="close" type="button" data-action="close-modal">×</button></div><p class="muted">${esc(project.title)} · Budget ${money(project.budget)}</p><form id="proposalForm"><div class="field"><label>Your bid (LKR) *</label><input type="number" name="bidAmount" min="0" step="100" required value="${esc(project.budget||'')}"></div><div class="field"><label>Estimated duration (days) *</label><input type="number" name="estimatedDays" min="1" required value="14"></div><div class="field"><label>Cover letter</label><textarea name="coverLetter" placeholder="Explain why you are suitable for this project…"></textarea></div><button class="btn" type="submit">Send proposal</button></form></section>`;
    document.body.append(backdrop);
    backdrop.addEventListener('click',e=>{if(e.target===backdrop)backdrop.remove();});
    $('#proposalForm',backdrop).addEventListener('submit',e=>{e.preventDefault();const form=new FormData(e.currentTarget);const bid=Number(form.get('bidAmount'));const days=Number(form.get('estimatedDays'));if(bid<0||days<1)return toast('Enter a valid bid and duration.');data.proposals.push({id:uid('proposal'),projectId,freelancerId:user.id,bidAmount:bid,estimatedDays:days,coverLetter:String(form.get('coverLetter')||'').trim(),status:'Pending',createdAt:new Date().toISOString()});saveData();backdrop.remove();toast('Your proposal has been submitted.');render();});
  }

  function authGuard(role) {
    const user=currentUser();
    if(!user || user.role!==role) { go(`${role}/login`); return false; }
    return true;
  }

  function render() {
    const route=currentRoute();
    if(route==='home') { app.innerHTML=homeView(); return; }
    const [base,query='']=route.split('?'); const parts=base.split('/');
    const role=parts[0];
    if((role==='client'||role==='freelancer') && (parts[1]==='register'||parts[1]==='login')) { app.innerHTML=authView(role,parts[1]); wireAuth(role,parts[1]); return; }
    if(role!=='client'&&role!=='freelancer') { app.innerHTML=homeView(); return; }
    if(!authGuard(role)) return;
    if(role==='freelancer') {
      switch(parts[1]) {
        case 'dashboard': app.innerHTML=freelancerDashboard(); break;
        case 'projects': app.innerHTML=freelancerProjects(); wireProjectSearch(); break;
        case 'proposals': app.innerHTML=freelancerProposals(); break;
        case 'profile': app.innerHTML=freelancerProfile(); wireFreelancerProfile(); break;
        case 'skills': app.innerHTML=freelancerSkills(); wireSkills(); break;
        default: go('freelancer/dashboard'); return;
      }
    } else {
      switch(parts[1]) {
        case 'dashboard': app.innerHTML=clientDashboard(); break;
        case 'profile': app.innerHTML=clientProfile(); wireClientProfile(); break;
        case 'create-project': app.innerHTML=projectForm(); wireProjectForm(); break;
        case 'project': {
          if(parts[3]==='edit') { const project=clientProjects(currentUser().id).find(p=>p.id===parts[2]); if(!project||project.status!=='Open'){go('client/projects');return;} app.innerHTML=projectForm(project);wireProjectForm(); }
          else {go('client/projects');return;} break;
        }
        case 'projects': app.innerHTML=clientProjectsView(); break;
        case 'proposals': {const params=new URLSearchParams(query);app.innerHTML=clientProposalsView(params.get('projectId'));break;}
        case 'matches': {const params=new URLSearchParams(query);app.innerHTML=clientMatchesView(params.get('projectId'));break;}
        case 'reports': app.innerHTML=clientReports(); break;
        default: go('client/dashboard'); return;
      }
    }
  }

  function setMessage(id,message,type='error') { const node=document.getElementById(id); if(node) node.innerHTML=`<div class="form-message ${type}">${esc(message)}</div>`; }
  function wireAuth(role,mode) {
    const form=$('#authForm');
    form.addEventListener('submit',event=>{
      event.preventDefault(); const email=$('#email').value.trim().toLowerCase(); const password=$('#password').value;
      if(mode==='register') {
        const confirm=$('#confirmPassword').value;
        if(password.length<8) return setMessage('authMessage','Use a password with at least 8 characters.');
        if(password!==confirm) return setMessage('authMessage','The passwords do not match.');
        if(data.users.some(user=>user.email.toLowerCase()===email)) return setMessage('authMessage','An account with this email already exists. Please log in.');
        let user;
        if(role==='freelancer') {
          const firstName=$('#firstName').value.trim(),lastName=$('#lastName').value.trim();
          user={id:uid('freelancer'),role,email,password,firstName,lastName,displayName:`${firstName} ${lastName}`.trim(),phone:$('#phone').value.trim(),country:$('#country').value.trim(),jobTitle:$('#jobTitle').value.trim(),skills:[],services:[],availability:'Available',hourlyRate:null,createdAt:new Date().toISOString()};
        } else {
          const displayName=$('#displayName').value.trim();
          user={id:uid('client'),role,email,password,displayName,firstName:displayName,phone:$('#phone').value.trim(),country:$('#country').value.trim(),clientType:$('#clientType').value,industry:$('#industry').value.trim(),contactPerson:$('#contactPerson').value.trim(),createdAt:new Date().toISOString()};
        }
        if(!email||!user.displayName) return setMessage('authMessage','Please complete all required fields.');
        data.users.push(user); saveData(); setSession(user); toast('Your account has been created.'); go(`${role}/dashboard`);
      } else {
        const user=data.users.find(item=>item.role===role&&item.email.toLowerCase()===email&&item.password===password);
        if(!user) return setMessage('authMessage','We could not find an account with those details. Check your email and password.');
        setSession(user); toast(`Welcome back, ${userName(user)}.`); go(`${role}/dashboard`);
      }
    });
  }

  function wireProjectSearch() {
    const search=$('#projectSearch'), skill=$('#projectSkill'), host=$('#browseProjects');
    const update=()=>{const term=search.value.trim().toLowerCase(), selected=skill.value;const result=data.projects.filter(p=>p.status==='Open'&&(!term||`${p.title} ${p.description}`.toLowerCase().includes(term))&&(!selected||(p.skills||[]).includes(selected)));host.innerHTML=result.length?result.map(projectCard).join(''):empty('No matching projects','Try another keyword or skill filter.');};
    search.addEventListener('input',update);skill.addEventListener('change',update);
  }
  function wireFreelancerProfile() {
    $('#freelancerProfileForm').addEventListener('submit',e=>{e.preventDefault();const user=currentUser(),form=new FormData(e.currentTarget);for(const key of ['firstName','lastName','phone','country','jobTitle','portfolio','availability'])user[key]=String(form.get(key)||'').trim();user.displayName=`${user.firstName} ${user.lastName}`.trim();user.hourlyRate=form.get('hourlyRate')===''?null:Number(form.get('hourlyRate'));saveData();toast('Profile saved.');render();});
  }
  function wireSkills() {
    $('#skillsForm').addEventListener('submit',e=>{e.preventDefault();const user=currentUser();user.skills=$$('input[name="skills"]:checked',e.currentTarget).map(x=>x.value);user.services=$('input[name="services"]',e.currentTarget).value.split(',').map(x=>x.trim()).filter(Boolean);saveData();toast('Skills and services updated.');});
  }
  function wireClientProfile() {
    $('#clientProfileForm').addEventListener('submit',e=>{e.preventDefault();const user=currentUser(),form=new FormData(e.currentTarget);for(const key of ['displayName','phone','clientType','country','industry','contactPerson'])user[key]=String(form.get(key)||'').trim();saveData();toast('Client profile saved.');render();});
  }
  function wireProjectForm() {
    const form=$('#projectForm'); const host=$('#requirements');
    $('#addRequirement').addEventListener('click',()=>host.insertAdjacentHTML('beforeend',requirementRow({priority:'Medium'})));
    form.addEventListener('click',e=>{const button=e.target.closest('[data-action="remove-requirement"]');if(button){const rows=$$('.requirement-item',host);if(rows.length>1)button.closest('.requirement-item').remove();else {button.closest('.requirement-item').querySelectorAll('input').forEach(x=>x.value='');}}});
    form.addEventListener('submit',e=>{e.preventDefault();const fd=new FormData(form);const title=String(fd.get('title')).trim(),description=String(fd.get('description')).trim();const budget=fd.get('budget')===''?null:Number(fd.get('budget'));if(!title||!description)return setMessage('projectMessage','Enter a project title and description.');if(budget!==null&&budget<0)return setMessage('projectMessage','Budget cannot be negative.');const requirements=$$('.requirement-item',host).map(row=>({title:$('.req-title',row).value.trim(),description:$('.req-description',row).value.trim(),priority:$('.req-priority',row).value})).filter(x=>x.title);const skills=$$('input[name="skills"]:checked',form).map(x=>x.value);const existingId=form.dataset.projectId;let project;
      if(existingId){project=data.projects.find(p=>p.id===existingId&&p.clientId===currentUser().id);if(!project)return setMessage('projectMessage','Project could not be found.');Object.assign(project,{title,description,budget,deadline:String(fd.get('deadline')||''),skills,requirements});}
      else {project={id:uid('project'),clientId:currentUser().id,title,description,budget,deadline:String(fd.get('deadline')||''),skills,requirements,status:'Open',postedAt:new Date().toISOString()};data.projects.unshift(project);}
      saveData();toast(existingId?'Project updated.':'Project published.');go('client/projects');
    });
  }

  document.addEventListener('click',event=>{
    const routeLink=event.target.closest('[data-route]'); if(routeLink){event.preventDefault();go(routeLink.dataset.route);return;}
    const action=event.target.closest('[data-action]'); if(!action)return;
    const kind=action.dataset.action;
    if(kind==='logout'){clearSession();toast('You have logged out.');go('home');}
    if(kind==='fill-demo'){const role=action.dataset.role;$('#email').value=role==='client'?'client@demo.test':'freelancer@demo.test';$('#password').value='Demo1234';}
    if(kind==='open-proposal'){const user=currentUser();if(!user||user.role!=='freelancer')return go('freelancer/login');showProposalModal(action.dataset.id);}
    if(kind==='close-modal'){const backdrop=action.closest('.modal-backdrop');if(backdrop)backdrop.remove();}
    if(kind==='remove-requirement'){const row=action.closest('.requirement-item');if(row)row.remove();}
    if(kind==='close-project'){const project=data.projects.find(p=>p.id===action.dataset.id&&p.clientId===currentUser().id);if(project&&confirm('Close this project? Freelancers will no longer be able to submit proposals.')){project.status='Closed';saveData();render();toast('Project closed.');}}
    if(kind==='proposal-decision'){
      const proposal=data.proposals.find(p=>p.id===action.dataset.id);if(!proposal||proposal.status!=='Pending')return;
      const project=data.projects.find(p=>p.id===proposal.projectId&&p.clientId===currentUser().id);if(!project||project.status!=='Open')return toast('This project is no longer open.');
      const decision=action.dataset.decision;
      if(decision==='Accepted'){
        if(!confirm('Accept this proposal? Other pending proposals for this project will be rejected.'))return;
        proposal.status='Accepted';data.proposals.filter(p=>p.projectId===project.id&&p.id!==proposal.id&&p.status==='Pending').forEach(p=>p.status='Rejected');
        if(!data.assignments.some(a=>a.proposalId===proposal.id))data.assignments.push({id:uid('assignment'),proposalId:proposal.id,status:'Active',createdAt:new Date().toISOString()});
        project.status='Assigned';
      } else {if(!confirm('Reject this proposal?'))return;proposal.status='Rejected';}
      saveData();render();toast(`Proposal ${decision.toLowerCase()}.`);
    }
  });

  window.addEventListener('hashchange',render);
  // Handle browser back/forward and route changes.
  render();
})();
