// routes/vote.js
// This is the most sensitive file in the app: it must let a person prove
// "I voted" without ever letting anyone (including an admin with full DB
// access) reconstruct "I voted FOR X".
//
// How secrecy is achieved:
//   1. `has_voted` records ONLY (user_id, position_id) -> stops double
//      voting. It never touches the candidate they picked.
//   2. `votes` records ONLY (position_id, candidate_id, random token).
//      It has no user_id column and no foreign key to `users` at all.
//   3. Both inserts happen inside a single database transaction, so a
//      vote is either fully counted or not recorded at all — but the
//      two tables are still structurally unlinked to each other.
const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const pool = require('../config/db');
const { requireLogin } = require('../middleware/auth');

router.get('/vote', requireLogin, async (req, res) => {
  try {
    if (!req.session.user.is_verified) {
      req.session.flashError = 'Your account must be verified before you can vote.';
      return res.redirect('/my-account');
    }

    const [elections] = await pool.query("SELECT * FROM elections WHERE status = 'open' LIMIT 1");
    const election = elections[0];
    if (!election) {
      return res.render('vote', { title: 'Piga Kura - Vote', election: null, ballot: [] });
    }

    const [positions] = await pool.query('SELECT * FROM positions WHERE election_id = ?', [election.election_id]);

    const [alreadyVoted] = await pool.query(
      'SELECT position_id FROM has_voted WHERE user_id = ? AND election_id = ?',
      [req.session.user.user_id, election.election_id]
    );
    const votedPositionIds = new Set(alreadyVoted.map(r => r.position_id));

    const ballot = [];
    for (const pos of positions) {
      const [candidates] = await pool.query(
        `SELECT c.candidate_id, c.slogan, c.manifesto, c.photo_path, u.full_name
         FROM candidates c JOIN users u ON u.user_id = c.user_id
         WHERE c.position_id = ? AND c.status = 'approved'`,
        [pos.position_id]
      );
      ballot.push({
        position: pos,
        candidates,
        alreadyVoted: votedPositionIds.has(pos.position_id)
      });
    }

    res.render('vote', { title: 'Piga Kura - Vote', election, ballot });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Error', message: 'Could not load the ballot.' });
  }
});

router.post('/vote/:positionId', requireLogin, async (req, res) => {
  const positionId = parseInt(req.params.positionId, 10);
  const { candidate_id } = req.body;

  if (!req.session.user.is_verified) {
    req.session.flashError = 'Your account must be verified before you can vote.';
    return res.redirect('/vote');
  }
  if (!candidate_id) {
    req.session.flashError = 'Please select a candidate before submitting.';
    return res.redirect('/vote');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [pos] = await conn.query('SELECT * FROM positions WHERE position_id = ?', [positionId]);
    if (pos.length === 0) throw new Error('Position not found.');
    const electionId = pos[0].election_id;

    // Confirm candidate genuinely belongs to this position & is approved
    const [cand] = await conn.query(
      "SELECT * FROM candidates WHERE candidate_id = ? AND position_id = ? AND status = 'approved'",
      [candidate_id, positionId]
    );
    if (cand.length === 0) throw new Error('Invalid candidate selection.');

    // Record that this voter has voted for this position (no candidate link)
    await conn.query(
      'INSERT INTO has_voted (user_id, election_id, position_id) VALUES (?, ?, ?)',
      [req.session.user.user_id, electionId, positionId]
    );

    // Record the anonymous ballot (no voter link)
    await conn.query(
      'INSERT INTO votes (election_id, position_id, candidate_id, ballot_token) VALUES (?, ?, ?, ?)',
      [electionId, positionId, candidate_id, uuidv4()]
    );

    await conn.commit();
    req.session.flashSuccess = 'Kura yako imepokelewa kwa siri! Your vote was recorded anonymously.';
    return res.redirect('/vote');
  } catch (err) {
    await conn.rollback();
    console.error(err);
    if (err.code === 'ER_DUP_ENTRY') {
      req.session.flashError = 'You have already voted for this position.';
    } else {
      req.session.flashError = err.message || 'Could not record your vote.';
    }
    return res.redirect('/vote');
  } finally {
    conn.release();
  }
});

// Public-ish live results (no voter identity ever appears here)
router.get('/results', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM results_tally');
    const grouped = {};
    for (const row of rows) {
      if (!grouped[row.position_title]) grouped[row.position_title] = [];
      grouped[row.position_title].push(row);
    }
    res.render('results', { title: 'Matokeo - Results', grouped });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Error', message: 'Could not load results.' });
  }
});

module.exports = router;
