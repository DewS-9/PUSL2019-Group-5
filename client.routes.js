const express = require('express');
const controller = require('../controllers/client.controller');
const { requireClient } = require('../middleware/auth');

const router = express.Router();

// All routes in this router require an authenticated client session.
router.use(requireClient);

router.get('/dashboard', controller.dashboard);
router.get('/profile', controller.showProfile);
router.get('/reports', controller.clientReports);
router.post('/profile', controller.updateProfile);

router.get('/projects', controller.listProjects);
router.get('/projects/new', controller.showNewProject);
router.post('/projects', controller.createProject);
router.get('/projects/:projectId', controller.showProject);
router.get('/projects/:projectId/edit', controller.showEditProject);
router.post('/projects/:projectId/edit', controller.updateProject);
router.post('/projects/:projectId/cancel', controller.cancelProject);
router.get('/projects/:projectId/proposals', controller.listProposals);
router.get('/projects/:projectId/matches', controller.projectMatches);
router.post('/proposals/:proposalId/decision', controller.decideProposal);

module.exports = router;
