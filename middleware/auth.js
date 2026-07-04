// middleware/auth.js
// Simple session-based guards used across the routes.

function requireLogin(req, res, next) {
  if (req.session && req.session.user) return next();
  req.session.flashError = 'Please log in to continue.';
  return res.redirect('/login');
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.user &&
      (req.session.user.role === 'admin' || req.session.user.role === 'super_admin')) {
    return next();
  }
  return res.status(403).render('error', {
    title: 'Hapana - Access Denied',
    message: 'Only admins can view this page.'
  });
}

function requireSuperAdmin(req, res, next) {
  if (req.session && req.session.user && req.session.user.role === 'super_admin') {
    return next();
  }
  return res.status(403).render('error', {
    title: 'Hapana - Access Denied',
    message: 'Only the super admin can grant admin rights.'
  });
}

// Makes the logged-in user (or null) available to every EJS view as `currentUser`
function attachUser(req, res, next) {
  res.locals.currentUser = (req.session && req.session.user) || null;
  res.locals.flashError = req.session.flashError || null;
  res.locals.flashSuccess = req.session.flashSuccess || null;
  delete req.session.flashError;
  delete req.session.flashSuccess;
  next();
}

module.exports = { requireLogin, requireAdmin, requireSuperAdmin, attachUser };
