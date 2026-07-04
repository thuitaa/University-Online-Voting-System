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

## 2. Requirements

- [XAMPP](https://www.apachefriends.org/) — start **only the MySQL module** from the control panel
- [Node.js 20+](https://nodejs.org/)

## 3. Setup

### Step 1 — Create the database
1. Open the XAMPP control panel and click **Start** next to MySQL.
2. Go to `http://localhost/phpmyadmin`.
3. Click the **SQL** tab, paste the full contents of `database/schema.sql`, and click **Go**.
   (This creates the `strath_kura` database, all tables, and seed data.)

### Step 2 — Configure the app
```bash
cd strath-kura
cp .env.example .env
```
Open `.env` and confirm the DB settings match your XAMPP MySQL (default XAMPP user is `root` with **no password**, so you usually don't need to change anything).

### Step 3 — Install & run
```bash
npm install
npm start
```
Visit **http://localhost:3000**

### Demo login
All seeded accounts use the password: **`Kura@2026`**

| ID Number  | Role         |
|------------|--------------|
| ADM0001    | Super Admin  |
| STAFF001   | Admin        |
| BBIT2201   | Voter        |
| LLB2202    | Voter        |
| BCOM2203   | Voter (approved candidate) |

> To generate a fresh bcrypt hash for a new demo password, run:
> `node scripts/hash-password.js YourPassword`

## 4. How the secret ballot works

Two tables work together so nobody — not even an admin with full database access — can link a voter to their choice:

- **`has_voted`** — records *that* a user voted for a position. No candidate info.
- **`votes`** — records *which* candidate got a vote. No user info, no foreign key to `users` at all.

Both rows are written in a single database transaction when you vote, so counts stay accurate, but the two facts ("who voted" and "who they picked") are never stored in the same row or table.

## 5. Project structure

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

## 6. Pages included

| Page | Route | Notes |
|---|---|---|
| Home | `/` | This year's election + approved candidates |
| Sign Up | `/signup` | Creates an unverified voter account |
| Log In | `/login` | Session-based auth |
| My Account | `/my-account` | Profile, candidacy status, voting history (never shows *who* you voted for) |
| Candidate Registration | `/candidate-registration` | Requires verified account; uploads photo + transcript PDF |
| Vote | `/vote` | One-time-per-position secret ballot |
| Results | `/results` | Live, anonymous tally |
| Admin Dashboard | `/admin` | Verify voters, approve/reject candidates, manage elections, grant/revoke admin rights, audit log |

## 7. Notes on the seed data

Candidate/voter names in `schema.sql` are **fictional Kenyan names created for this demo** — not real Strathmore students or staff. Swap in real (consenting) participants' details before using this for an actual election.

## 8. Security notes for going to production

This is a strong teaching/prototype base, not a hardened production system. Before a real election, you'd want to add: HTTPS, CSRF tokens on forms, rate limiting on login, stronger session store (e.g. Redis) instead of in-memory sessions, virus scanning on uploaded files, and a professional security review of the anonymity guarantees.
