
const express = require('express');
const database = require('../db');
const auth = require('../auth');
const ollama = require('../ollama');

const db = database.db;
const router = express.Router();

router.post('/login', function (req, res) {
  const result = auth.login(req.body.username, req.body.password);
  if (!result) {
    return res.status(401).json({ error: 'Λάθος email/όνομα χρήστη ή κωδικός' });
  }
  if (result.error) {
    return res.status(403).json({ error: result.error });
  }
  res.json(result);
});

router.post('/logout', auth.requireLogin, function (req, res) {
  auth.logout(req.token);
  res.json({ ok: true });
});

router.get('/me', auth.requireLogin, function (req, res) {
  res.json(req.user);
});


router.get('/settings', async function (req, res) {
  const ai = await ollama.status();
  res.json({ ai: ai });
});

module.exports = router;
