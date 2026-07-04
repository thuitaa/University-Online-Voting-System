// routes/admin.js
const express = require('express');
const router = express.Router();
const pool = require('../config/db');
const { requireLogin, requireAdmin, requireSuperAdmin } = require('../middleware/auth');

async function logAction(adminId, action, table, targetId) {
  await pool.query(
    'INSERT INTO audit_log (admin_id, action, target_table, target_id) VALUES (?, ?, ?, ?)',
    [adminId, action, table, targetId]
  );
}

// ---------- Dashboard ----------
router.get('/admin', requireLogin, requireAdmin, async (req, res) => {
  try {
    const [users] = await pool.query('SELECT * FROM users ORDER BY created_at DESC');
    const [candidates] = await pool.query(
      `SELECT c.*, u.full_name, u.id_number, p.title AS position_title
       FROM candidates c
       JOIN users u ON u.user_id = c.user_id
       JOIN positions p ON p.position_id = c.position_id
       ORDER BY c.applied_at DESC`
    );
    const [elections] = await pool.query('SELECT * FROM elections ORDER BY start_date DESC');
    const [auditLog] = await pool.query(
      `SELECT al.*, u.full_name AS admin_name FROM audit_log al
       LEFT JOIN users u ON u.user_id = al.admin_id
       ORDER BY al.created_at DESC LIMIT 30`
    );

    res.render('admin', {
      title: 'Admin Dashboard',
      users,
      candidates,
      elections,
      auditLog,
      isSuperAdmin: req.session.user.role === 'super_admin'
    });
  } catch (err) {
    console.error(err);
    res.status(500).render('error', { title: 'Error', message: 'Could not load admin dashboard.' });
  }
});

// ---------- Verify / unverify a voter ----------
router.post('/admin/users/:id/verify', requireLogin, requireAdmin, async (req, res) => {
  try {
    await pool.query('UPDATE users SET is_verified = 1 WHERE user_id = ?', [req.params.id]);
    await logAction(req.session.user.user_id, 'Verified user', 'users', req.params.id);
    req.session.flashSuccess = 'User verified successfully.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not verify user.';
  }
  res.redirect('/admin');
});

/* ============ CHANGE THIS ENTIRE ROUTE ============
   Old version was just:

   router.post('/admin/users/:id/toggle-active', requireLogin, requireAdmin, async (req, res) => {
     try {
       await pool.query('UPDATE users SET is_active = NOT is_active WHERE user_id = ?', [req.params.id]);
       await logAction(req.session.user.user_id, 'Toggled active status', 'users', req.params.id);
       req.session.flashSuccess = 'User status updated.';
     } catch (err) {
       console.error(err);
       req.session.flashError = 'Could not update user status.';
     }
     res.redirect('/admin');
   });

   Replace it with the version below, which looks up the target user's
   role first and blocks the action unless the acting user is the super admin. */
router.post('/admin/users/:id/toggle-active', requireLogin, requireAdmin, async (req, res) => {
  try {
    const [[target]] = await pool.query('SELECT role FROM users WHERE user_id = ?', [req.params.id]);
    if (!target) {
      req.session.flashError = 'User not found.';
      return res.redirect('/admin');
    }

    // Only the super admin may disable/enable another admin or the super admin.
    // A regular admin may only toggle plain voters/candidates.
    const targetIsAdminOrAbove = target.role === 'admin' || target.role === 'super_admin';
    if (targetIsAdminOrAbove && req.session.user.role !== 'super_admin') {
      req.session.flashError = 'Only the super admin can disable or enable an admin account.';
      return res.redirect('/admin');
    }

    await pool.query('UPDATE users SET is_active = NOT is_active WHERE user_id = ?', [req.params.id]);
    await logAction(req.session.user.user_id, 'Toggled active status', 'users', req.params.id);
    req.session.flashSuccess = 'User status updated.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not update user status.';
  }
  res.redirect('/admin');
});
/* ============ END CHANGE ============ */

// ---------- Edit a user's basic details ----------
router.post('/admin/users/:id/edit', requireLogin, requireAdmin, async (req, res) => {
  const { full_name, email, phone, school_or_dept, user_type } = req.body;
  try {
    await pool.query(
      `UPDATE users SET full_name = ?, email = ?, phone = ?, school_or_dept = ?, user_type = ?
       WHERE user_id = ?`,
      [full_name, email, phone, school_or_dept, user_type, req.params.id]
    );
    await logAction(req.session.user.user_id, 'Edited user record', 'users', req.params.id);
    req.session.flashSuccess = 'User details updated.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not update user details.';
  }
  res.redirect('/admin');
});

// ---------- Approve / reject a candidacy application ----------
router.post('/admin/candidates/:id/approve', requireLogin, requireAdmin, async (req, res) => {
  try {
    await pool.query(
      `UPDATE candidates SET status = 'approved', reviewed_by = ?, reviewed_at = NOW() WHERE candidate_id = ?`,
      [req.session.user.user_id, req.params.id]
    );
    const [[c]] = await pool.query('SELECT user_id FROM candidates WHERE candidate_id = ?', [req.params.id]);
    if (c) {
      await pool.query("UPDATE users SET role = 'candidate' WHERE user_id = ?", [c.user_id]);
    }
    await logAction(req.session.user.user_id, 'Approved candidacy', 'candidates', req.params.id);
    req.session.flashSuccess = 'Candidate approved and added to the ballot.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not approve candidate.';
  }
  res.redirect('/admin');
});

router.post('/admin/candidates/:id/reject', requireLogin, requireAdmin, async (req, res) => {
  const { rejection_reason } = req.body;
  try {
    await pool.query(
      `UPDATE candidates SET status = 'rejected', rejection_reason = ?, reviewed_by = ?, reviewed_at = NOW() WHERE candidate_id = ?`,
      [rejection_reason || 'Did not meet eligibility criteria', req.session.user.user_id, req.params.id]
    );
    await logAction(req.session.user.user_id, 'Rejected candidacy', 'candidates', req.params.id);
    req.session.flashSuccess = 'Candidate application rejected.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not reject candidate.';
  }
  res.redirect('/admin');
});

// ---------- Manage election status ----------
router.post('/admin/elections/:id/status', requireLogin, requireAdmin, async (req, res) => {
  const { status } = req.body;
  if (!['upcoming', 'open', 'closed'].includes(status)) {
    req.session.flashError = 'Invalid election status.';
    return res.redirect('/admin');
  }
  try {
    await pool.query('UPDATE elections SET status = ? WHERE election_id = ?', [status, req.params.id]);
    await logAction(req.session.user.user_id, `Set election status to ${status}`, 'elections', req.params.id);
    req.session.flashSuccess = 'Election status updated.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not update election status.';
  }
  res.redirect('/admin');
});

// ---------- Share admin rights (super admin only) ----------
router.post('/admin/users/:id/grant-admin', requireLogin, requireSuperAdmin, async (req, res) => {
  try {
    await pool.query("UPDATE users SET role = 'admin' WHERE user_id = ?", [req.params.id]);
    await pool.query(
      'INSERT INTO admin_grants (user_id, granted_by) VALUES (?, ?)',
      [req.params.id, req.session.user.user_id]
    );
    await logAction(req.session.user.user_id, 'Granted admin rights', 'users', req.params.id);
    req.session.flashSuccess = 'Admin rights granted.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not grant admin rights.';
  }
  res.redirect('/admin');
});

router.post('/admin/users/:id/revoke-admin', requireLogin, requireSuperAdmin, async (req, res) => {
  try {
    await pool.query("UPDATE users SET role = 'voter' WHERE user_id = ?", [req.params.id]);
    await pool.query(
      'UPDATE admin_grants SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL',
      [req.params.id]
    );
    await logAction(req.session.user.user_id, 'Revoked admin rights', 'users', req.params.id);
    req.session.flashSuccess = 'Admin rights revoked.';
  } catch (err) {
    console.error(err);
    req.session.flashError = 'Could not revoke admin rights.';
  }
  res.redirect('/admin');
});

module.exports = router;