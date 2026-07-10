# Strath KURA
### Strathmore University Online Voting System
*"Kura yako, sauti yako!"*

A full-stack e-voting platform: Node.js + Express backend, EJS/HTML/CSS/JS frontend, MySQL database (managed through XAMPP/phpMyAdmin).

---

## 1. Why Node.js + XAMPP together (read this first)

XAMPP bundles **Apache, MySQL, PHP, and phpMyAdmin**. This project uses only the **MySQL** part of XAMPP — Apache/PHP are not used, because running a PHP server and a Node server side-by-side for the same app would conflict and add no benefit. Node's Express server replaces Apache/PHP entirely; it talks to the same MySQL database that XAMPP manages, and you still get to browse/edit the data visually in phpMyAdmin.

```
 [ Browser ] --> [ Node.js / Express server, port 3000 ] --> [ MySQL (started by XAMPP), port 3306 ]
                                                                     ^
                                                              phpMyAdmin (optional GUI)
```

## 2. How the secret ballot works

Two tables work together so nobody — not even an admin with full database access — can link a voter to their choice:

- **`has_voted`** — records *that* a user voted for a position. No candidate info.
- **`votes`** — records *which* candidate got a vote. No user info, no foreign key to `users` at all.

Both rows are written in a single database transaction when you vote, so counts stay accurate, but the two facts ("who voted" and "who they picked") are never stored in the same row or table.

## 3. Project structure

```
strath-kura/
├── server.js              # Express app entry point
├── config/db.js           # MySQL connection pool
├── middleware/auth.js     # Login/role guards
├── routes/                # auth, account, candidates, vote, admin
├── views/                 # EJS templates (all pages)
├── public/css/style.css   # Strathmore navy/gold theme
├── public/js/main.js      # Toasts, ballot UI, validation
├── public/uploads/        # Candidate photos & transcripts
├── database/schema.sql    # Full DB schema + seed data
└── scripts/hash-password.js
```

