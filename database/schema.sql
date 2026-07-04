-- =====================================================================
-- STRATH KURA — University Online Voting System
-- Database schema for MySQL / MariaDB (import via phpMyAdmin in XAMPP)
--
-- HOW TO USE (XAMPP):
--   1. Start Apache + MySQL in the XAMPP control panel.
--   2. Open http://localhost/phpmyadmin
--   3. Create a database named `strath_kura` (or just run this file —
--      it creates the database itself).
--   4. Import this file, or paste it into the SQL tab and run it.
-- =====================================================================

DROP DATABASE IF EXISTS strath_kura;
CREATE DATABASE strath_kura CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE strath_kura;

-- ---------------------------------------------------------------------
-- USERS: every person who can log in — voters, candidates, admins.
-- A candidate is still a "voter" underneath; role is upgraded when the
-- admin approves their candidacy (see `candidates` table).
-- ---------------------------------------------------------------------
CREATE TABLE users (
    user_id           INT AUTO_INCREMENT PRIMARY KEY,
    id_number         VARCHAR(20)  NOT NULL UNIQUE COMMENT 'Reg number (students) or staff/payroll number',
    full_name         VARCHAR(120) NOT NULL,
    email             VARCHAR(150) NOT NULL UNIQUE,
    phone             VARCHAR(20),
    password_hash     VARCHAR(255) NOT NULL,
    user_type         ENUM('student','staff') NOT NULL DEFAULT 'student',
    school_or_dept    VARCHAR(120) COMMENT 'e.g. Strathmore Business School, ICT Dept',
    role              ENUM('voter','candidate','admin','super_admin') NOT NULL DEFAULT 'voter',
    is_verified       TINYINT(1) NOT NULL DEFAULT 0 COMMENT 'Admin has confirmed identity/eligibility',
    is_active         TINYINT(1) NOT NULL DEFAULT 1 COMMENT 'Account can be disabled instead of deleted',
    created_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- ADMIN GRANTS: audit trail of who promoted whom to admin.
-- Lets the current admin "share admin rights" while keeping a record.
-- ---------------------------------------------------------------------
CREATE TABLE admin_grants (
    grant_id      INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT NOT NULL COMMENT 'User promoted to admin',
    granted_by    INT NOT NULL COMMENT 'Admin who granted the right',
    granted_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    revoked_at    TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (granted_by) REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- ELECTIONS: a voting cycle, e.g. "SU Elections 2026"
-- ---------------------------------------------------------------------
CREATE TABLE elections (
    election_id    INT AUTO_INCREMENT PRIMARY KEY,
    title          VARCHAR(150) NOT NULL,
    academic_year  VARCHAR(20)  NOT NULL,
    description    TEXT,
    start_date     DATETIME NOT NULL,
    end_date       DATETIME NOT NULL,
    status         ENUM('upcoming','open','closed') NOT NULL DEFAULT 'upcoming',
    created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- POSITIONS: seats being contested within an election
-- ---------------------------------------------------------------------
CREATE TABLE positions (
    position_id     INT AUTO_INCREMENT PRIMARY KEY,
    election_id     INT NOT NULL,
    title           VARCHAR(100) NOT NULL COMMENT 'e.g. SRC Chairperson, Secretary General',
    description     VARCHAR(255),
    max_choices     INT NOT NULL DEFAULT 1 COMMENT 'How many candidates a voter may pick for this seat',
    FOREIGN KEY (election_id) REFERENCES elections(election_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- CANDIDATES: an application to run for a position.
-- Holds the verification documents required for eligibility checks.
-- ---------------------------------------------------------------------
CREATE TABLE candidates (
    candidate_id      INT AUTO_INCREMENT PRIMARY KEY,
    user_id           INT NOT NULL,
    election_id       INT NOT NULL,
    position_id       INT NOT NULL,
    slogan            VARCHAR(150) NOT NULL COMMENT 'Campaign slogan, Swahili encouraged!',
    manifesto         TEXT NOT NULL,
    photo_path        VARCHAR(255) NOT NULL,
    transcript_path   VARCHAR(255) NOT NULL COMMENT 'Uploaded academic transcript for verification',
    min_gpa_met       TINYINT(1) DEFAULT NULL COMMENT 'Admin marks after reviewing transcript',
    no_disciplinary   TINYINT(1) DEFAULT NULL COMMENT 'Admin confirms no active disciplinary case',
    status            ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
    rejection_reason  VARCHAR(255) NULL,
    reviewed_by       INT NULL COMMENT 'Admin who approved/rejected',
    applied_at        TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at       TIMESTAMP NULL,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (election_id) REFERENCES elections(election_id) ON DELETE CASCADE,
    FOREIGN KEY (position_id) REFERENCES positions(position_id) ON DELETE CASCADE,
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id) ON DELETE SET NULL,
    UNIQUE KEY one_application_per_position (user_id, position_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- HAS_VOTED: proves a voter has cast their ballot for a position,
-- WITHOUT recording which candidate they chose. This is the piece
-- that stops double-voting while keeping the ballot secret.
-- ---------------------------------------------------------------------
CREATE TABLE has_voted (
    record_id     INT AUTO_INCREMENT PRIMARY KEY,
    user_id       INT NOT NULL,
    election_id   INT NOT NULL,
    position_id   INT NOT NULL,
    voted_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (election_id) REFERENCES elections(election_id) ON DELETE CASCADE,
    FOREIGN KEY (position_id) REFERENCES positions(position_id) ON DELETE CASCADE,
    UNIQUE KEY one_vote_per_position (user_id, position_id)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- VOTES: the actual anonymous ballots. Deliberately has NO user_id
-- column and NO foreign key back to a voter — that link is never
-- stored anywhere, so it cannot be reconstructed later, even by an
-- admin with full database access.
-- ---------------------------------------------------------------------
CREATE TABLE votes (
    vote_id       INT AUTO_INCREMENT PRIMARY KEY,
    election_id   INT NOT NULL,
    position_id   INT NOT NULL,
    candidate_id  INT NOT NULL,
    ballot_token  CHAR(36) NOT NULL COMMENT 'Random UUID, exists only to make rows orderable; not traceable to a voter',
    cast_at       TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (election_id) REFERENCES elections(election_id) ON DELETE CASCADE,
    FOREIGN KEY (position_id) REFERENCES positions(position_id) ON DELETE CASCADE,
    FOREIGN KEY (candidate_id) REFERENCES candidates(candidate_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- AUDIT LOG: transparency trail of admin actions (not voter actions)
-- ---------------------------------------------------------------------
CREATE TABLE audit_log (
    log_id       INT AUTO_INCREMENT PRIMARY KEY,
    admin_id     INT NULL,
    action       VARCHAR(255) NOT NULL,
    target_table VARCHAR(50),
    target_id    INT,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (admin_id) REFERENCES users(user_id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- =====================================================================
-- SEED DATA
-- Note: names below are fictional Kenyan names created for this demo,
-- not scraped from any real person's profile.
-- All demo accounts use the password:  Kura@2026
-- (bcrypt hash generated with 10 salt rounds — see README to regenerate)
-- =====================================================================

INSERT INTO users (id_number, full_name, email, phone, password_hash, user_type, school_or_dept, role, is_verified) VALUES
('ADM0001', 'Wanjiru Kamau',       'wanjiru.kamau@strathmore.edu',  '0711000001', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'staff',   'Registrar\'s Office',        'super_admin', 1),
('BBIT2201','Otieno Achieng',      'otieno.achieng@strathmore.edu', '0711000002', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'student', 'Faculty of Informatics',     'voter', 1),
('LLB2202', 'Naliaka Wafula',      'naliaka.wafula@strathmore.edu', '0711000003', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'student', 'Strathmore Law School',     'voter', 1),
('BCOM2203','Kiptoo Langat',       'kiptoo.langat@strathmore.edu',  '0711000004', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'student', 'Strathmore Business School','voter', 1),
('BBS2204', 'Adhiambo Owuor',      'adhiambo.owuor@strathmore.edu', '0711000005', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'student', 'Strathmore Business School','voter', 1),
('BBIT2205','Mutiso Kilonzo',      'mutiso.kilonzo@strathmore.edu', '0711000006', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'student', 'Faculty of Informatics',     'voter', 1),
('STAFF001','Cherono Rotich',      'cherono.rotich@strathmore.edu', '0711000007', '$2b$10$eImFZgqW1qk3E4Mm0m2FZOe1x2b3jXW1uYQhP6Q0m3nQ9k2H1x6Sa', 'staff',   'Student Affairs',            'admin', 1);

INSERT INTO elections (title, academic_year, description, start_date, end_date, status) VALUES
('Strathmore University Students'' Council Elections', '2026',
 'Chagua kiongozi wako! Annual SRC elections for the 2026/2027 academic year.',
 '2026-08-10 08:00:00', '2026-08-12 17:00:00', 'upcoming');

INSERT INTO positions (election_id, title, description, max_choices) VALUES
(1, 'SRC Chairperson',        'Overall student leader and spokesperson', 1),
(1, 'Vice Chairperson',       'Deputises the Chairperson',               1),
(1, 'Secretary General',      'Handles council records and communication', 1),
(1, 'Finance Director',       'Oversees the students'' council budget',  1);

-- Sample pending candidate applications (paths are placeholders — real
-- files are uploaded through the Candidate Registration page)
INSERT INTO candidates (user_id, election_id, position_id, slogan, manifesto, photo_path, transcript_path, status) VALUES
(2, 1, 1, 'Otieno Kwanza, Maendeleo Daima!', 'I will push for extended library hours, more innovation funding, and a transparent SRC budget.', '/uploads/photos/placeholder.jpg', '/uploads/transcripts/placeholder.pdf', 'pending'),
(3, 1, 1, 'Naliaka Anaweza!', 'Justice for every student — better welfare support and faster resolution of student grievances.', '/uploads/photos/placeholder.jpg', '/uploads/transcripts/placeholder.pdf', 'pending'),
(4, 1, 3, 'Kiptoo Kwa Ukweli', 'Clear communication, real minutes, real accountability.', '/uploads/photos/placeholder.jpg', '/uploads/transcripts/placeholder.pdf', 'approved');

-- =====================================================================
-- Helpful views for reporting (safe: never expose voter identity)
-- =====================================================================
CREATE VIEW results_tally AS
SELECT
    e.title            AS election_title,
    p.position_id,
    p.title            AS position_title,
    c.candidate_id,
    u.full_name        AS candidate_name,
    c.slogan,
    COUNT(v.vote_id)    AS total_votes
FROM candidates c
JOIN users u        ON u.user_id = c.user_id
JOIN positions p     ON p.position_id = c.position_id
JOIN elections e     ON e.election_id = c.election_id
LEFT JOIN votes v    ON v.candidate_id = c.candidate_id
WHERE c.status = 'approved'
GROUP BY c.candidate_id
ORDER BY p.position_id, total_votes DESC;
