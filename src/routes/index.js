// src/routes/index.js
// Central router - mounts all sub-routes
const express   = require('express');
const router    = express.Router();
const auth      = require('../middleware/auth');

const authCtrl  = require('../controllers/authController');
const contactsCtrl = require('../controllers/contactsController');
const dealsCtrl = require('../controllers/dealsController');
const actCtrl   = require('../controllers/activitiesController');

// ── AUTH ROUTES (public) ─────────────────────────────────────
router.post('/auth/register', authCtrl.register);
router.post('/auth/login',    authCtrl.login);
router.get('/auth/me',        auth, authCtrl.me);

// ── CONTACTS ROUTES (protected) ──────────────────────────────
router.get('/contacts',     auth, contactsCtrl.getAll);
router.get('/contacts/:id', auth, contactsCtrl.getOne);
router.post('/contacts',    auth, contactsCtrl.create);
router.put('/contacts/:id', auth, contactsCtrl.update);
router.delete('/contacts/:id', auth, contactsCtrl.remove);

// ── DEALS ROUTES (protected) ─────────────────────────────────
router.get('/deals',             auth, dealsCtrl.getAll);
router.get('/deals/pipeline',    auth, dealsCtrl.pipelineSummary);
router.get('/deals/:id',         auth, dealsCtrl.getOne);
router.post('/deals',            auth, dealsCtrl.create);
router.put('/deals/:id',         auth, dealsCtrl.update);
router.delete('/deals/:id',      auth, dealsCtrl.remove);

// ── ACTIVITIES ROUTES (protected) ────────────────────────────
router.get('/activities',         auth, actCtrl.getAll);
router.post('/activities',        auth, actCtrl.create);
router.patch('/activities/:id/toggle', auth, actCtrl.toggle);
router.delete('/activities/:id',  auth, actCtrl.remove);

// ── EMAILS ROUTES (protected) ────────────────────────────────
router.get('/emails',          auth, actCtrl.getEmails);
router.post('/emails',         auth, actCtrl.sendEmail);
router.patch('/emails/:id/read', auth, actCtrl.markRead);

// ── REMINDERS ROUTES (protected) ─────────────────────────────
router.get('/reminders',            auth, actCtrl.getReminders);
router.post('/reminders',           auth, actCtrl.createReminder);
router.patch('/reminders/:id/toggle', auth, actCtrl.toggleReminder);
router.delete('/reminders/:id',     auth, actCtrl.deleteReminder);

module.exports = router;
