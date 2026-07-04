// server.js — Strath KURA
require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');

const { attachUser } = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const accountRoutes = require('./routes/account');
const candidateRoutes = require('./routes/candidates');
const voteRoutes = require('./routes/vote');
const adminRoutes = require('./routes/admin');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'strath-kura-dev-secret',
  resave: false,
  saveUninitialized: false,
  cookie: {
    maxAge: 1000 * 60 * 60 * 2, // 2 hours
    httpOnly: true
  }
}));

app.use(attachUser);

app.use('/', authRoutes);
app.use('/', accountRoutes);
app.use('/', candidateRoutes);
app.use('/', voteRoutes);
app.use('/', adminRoutes);

app.use((req, res) => {
  res.status(404).render('error', { title: 'Haipatikani - Not Found', message: 'That page does not exist.' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Strath KURA running at http://localhost:${PORT}`);
});
