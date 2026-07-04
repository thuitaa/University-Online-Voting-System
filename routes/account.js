// routes/account.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireLogin } = require('../middleware/auth');

// ---------- Homepage ----------
router.get('/', async (req, res) => {
  try {
    const [elections] = await pool.query(
      "SELECT * FROM elections ORDER BY start_date DESC LIMIT 1"
    );
    const election = elections[0] || null;
    let candidates = [];
    let positions = [];

    if (election) {
      const [pos] = await pool.query('SELECT * FROM positions WHERE election_id = ?', [election.election_id]);
      positions = pos;

      const [cands] = await pool.query(
        `SELECT c.*, u.full_name, p.title AS position_title
         FROM candidates c
         JOIN users u ON u.user_id = c.user_id
         JOIN positions p ON p.position_id = c.position_id
         WHERE c.election_id = ? AND c.status = 'approved'
         ORDER BY p.position_id`,
        [election.election_id]
      );
      candidates = cands;
    }

    res.render('home', { title: 'Strath KURA - Nyumbani', election, positions, candidates });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Error', message: 'Could not load homepage.' });
  }
});

// ---------- My Account ----------
router.get('/my-account', requireLogin, async (req, res) => {
  try {
    const [[user]] = await pool.query('SELECT * FROM users WHERE user_id = ?', [req.session.user.user_id]);
    const [applications] = await pool.query(
      `SELECT c.*, p.title AS position_title, e.title AS election_title
       FROM candidates c
       JOIN positions p ON p.position_id = c.position_id
       JOIN elections e ON e.election_id = c.election_id
       WHERE c.user_id = ? ORDER BY c.applied_at DESC`,
      [req.session.user.user_id]
    );
    const [votingHistory] = await pool.query(
      `SELECT hv.position_id, hv.voted_at, p.title AS position_title
       FROM has_voted hv JOIN positions p ON p.position_id = hv.position_id
       WHERE hv.user_id = ? ORDER BY hv.voted_at DESC`,
      [req.session.user.user_id]
    );

    res.render('account', { title: 'Akaunti Yangu - My Account', user, applications, votingHistory });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Error', message: 'Could not load your account.' });
  }
});

router.post('/my-account/edit', requireLogin, async (req, res) => {
  const { phone, school_or_dept } = req.body;
  try {
    await pool.query(
      'UPDATE users SET phone = ?, school_or_dept = ? WHERE user_id = ?',
      [phone, school_or_dept, req.session.user.user_id]
    );
    req.session.flashSuccess = 'Account details updated successfully.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not update your details.';
  }
  res.redirect('/my-account');
});

module.exports = router;
