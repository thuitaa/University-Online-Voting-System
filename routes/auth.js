// routes/auth.js
const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const pool = require('../config/db');

// ---------- SIGN UP ----------
router.get('/signup', (req, res) => {
  res.render('signup', { title: 'Jisajili - Sign Up' });
});

router.post('/signup', async (req, res) => {
  const { id_number, full_name, email, phone, password, confirm_password, user_type, school_or_dept } = req.body;

  try {
    if (!id_number || !full_name || !email || !password || !user_type) {
      req.session.flashError = 'Tafadhali jaza sehemu zote muhimu (please fill all required fields).';
      return res.redirect('/signup');
    }
    if (password !== confirm_password) {
      req.session.flashError = 'Passwords do not match.';
      return res.redirect('/signup');
    }
    if (password.length < 8) {
      req.session.flashError = 'Password must be at least 8 characters.';
      return res.redirect('/signup');
    }

    const [existing] = await pool.query(
      'SELECT user_id FROM users WHERE email = ? OR id_number = ?',
      [email, id_number]
    );
    if (existing.length > 0) {
      req.session.flashError = 'An account with that email or ID/reg number already exists.';
      return res.redirect('/signup');
    }

    const hash = await bcrypt.hash(password, 10);
    await pool.query(
      `INSERT INTO users (id_number, full_name, email, phone, password_hash, user_type, school_or_dept, role, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'voter', 0)`,
      [id_number, full_name, email, phone || null, hash, user_type, school_or_dept || null]
    );

    req.session.flashSuccess = 'Umefanikiwa! Account created. An admin will verify your eligibility before voting opens. You can log in now.';
    return res.redirect('/login');
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Something went wrong creating your account. Please try again.';
    return res.redirect('/signup');
  }
});

// ---------- LOGIN ----------
router.get('/login', (req, res) => {
  res.render('login', { title: 'Ingia - Log In' });
});

router.post('/login', async (req, res) => {
  const { id_number, password } = req.body;
  try {
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE id_number = ? OR email = ?',
      [id_number, id_number]
    );

    if (rows.length === 0) {
      req.session.flashError = 'Invalid ID/reg number or password.';
      return res.redirect('/login');
    }

    const user = rows[0];
    if (!user.is_active) {
      req.session.flashError = 'This account has been disabled. Contact the electoral admin.';
      return res.redirect('/login');
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      req.session.flashError = 'Invalid ID/reg number or password.';
      return res.redirect('/login');
    }

    req.session.user = {
      user_id: user.user_id,
      id_number: user.id_number,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      is_verified: !!user.is_verified,
      user_type: user.user_type
    };
    req.session.flashSuccess = `Karibu, ${user.full_name.split(' ')[0]}! Login successful.`;
    return res.redirect('/');
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Login failed. Please try again.';
    return res.redirect('/login');
  }
});

// ---------- LOGOUT ----------
router.get('/logout', (req, res) => {
  req.session.destroy(() => {
    res.redirect('/login');
  });
});

module.exports = router;
