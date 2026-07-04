// routes/candidates.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('../config/db');
const { requireLogin } = require('../middleware/auth');

// ---------- File upload config ----------
const photoDir = path.join(__dirname, '..', 'public', 'uploads', 'photos');
const transcriptDir = path.join(__dirname, '..', 'public', 'uploads', 'transcripts');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'photo') cb(null, photoDir);
    else cb(null, transcriptDir);
  },
  filename: (req, file, cb) => {
    const unique = `${req.session.user.user_id}-${Date.now()}${path.extname(file.originalname)}`;
    cb(null, unique);
  }
});

function fileFilter(req, file, cb) {
  if (file.fieldname === 'photo') {
    const ok = ['.jpg', '.jpeg', '.png', '.webp'].includes(path.extname(file.originalname).toLowerCase());
    return cb(ok ? null : new Error('Photo must be JPG, PNG, or WEBP.'), ok);
  }
  if (file.fieldname === 'transcript') {
    const ok = path.extname(file.originalname).toLowerCase() === '.pdf';
    return cb(ok ? null : new Error('Transcript must be a PDF.'), ok);
  }
  cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});

// ---------- Candidate registration page ----------
router.get('/candidate-registration', requireLogin, async (req, res) => {
  try {
    const [elections] = await pool.query(
      "SELECT * FROM elections WHERE status IN ('upcoming','open') ORDER BY start_date DESC LIMIT 1"
    );
    const election = elections[0] || null;
    let positions = [];
    let existingApplication = null;

    if (election) {
      const [pos] = await pool.query('SELECT * FROM positions WHERE election_id = ?', [election.election_id]);
      positions = pos;

      const [existing] = await pool.query(
        'SELECT * FROM candidates WHERE user_id = ? AND election_id = ?',
        [req.session.user.user_id, election.election_id]
      );
      existingApplication = existing[0] || null;
    }

    res.render('candidate-registration', {
      title: 'Jiandikishe - Candidate Registration',
      election,
      positions,
      existingApplication
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Error', message: 'Could not load candidate registration.' });
  }
});

router.post(
  '/candidate-registration',
  requireLogin,
  upload.fields([{ name: 'photo', maxCount: 1 }, { name: 'transcript', maxCount: 1 }]),
  async (req, res) => {
    const { election_id, position_id, slogan, manifesto, eligibility_confirm } = req.body;

    try {
      if (!req.session.user.is_verified) {
        req.session.flashError = 'Your account must be verified by an admin before you can run as a candidate.';
        return res.redirect('/candidate-registration');
      }
      if (!eligibility_confirm) {
        req.session.flashError = 'You must confirm you meet the eligibility requirements.';
        return res.redirect('/candidate-registration');
      }
      if (!req.files || !req.files.photo || !req.files.transcript) {
        req.session.flashError = 'Both a photo and your academic transcript (PDF) are required.';
        return res.redirect('/candidate-registration');
      }
      if (!slogan || !manifesto || slogan.length > 150) {
        req.session.flashError = 'Please provide a slogan (max 150 chars) and a manifesto.';
        return res.redirect('/candidate-registration');
      }

      const photoPath = `/uploads/photos/${req.files.photo[0].filename}`;
      const transcriptPath = `/uploads/transcripts/${req.files.transcript[0].filename}`;

      await pool.query(
        `INSERT INTO candidates (user_id, election_id, position_id, slogan, manifesto, photo_path, transcript_path, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [req.session.user.user_id, election_id, position_id, slogan, manifesto, photoPath, transcriptPath]
      );

      req.session.flashSuccess = 'Umesajiliwa! Your candidacy application was submitted and is pending admin verification.';
      return res.redirect('/my-account');
    } catch (err) {
      console.error(err);
      if (err.code === 'ER_DUP_ENTRY') {
        req.session.flashError = 'You have already applied for that position.';
      } else {
        req.session.flashError = err.message || 'Could not submit your application.';
      }
      return res.redirect('/candidate-registration');
    }
  }
);

module.exports = router;
