-- ============================================================================
-- Campus Placement & Internship Management System
-- File: schema.sql
-- Database Engine: MySQL 8.0+
-- Description: Normalized (3NF) relational schema with Primary Keys, Foreign
--              Keys, UNIQUE, NOT NULL, CHECK constraints, Weak Entity, and
--              Multivalued Attributes.
-- ============================================================================

CREATE DATABASE IF NOT EXISTS campus_placement_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campus_placement_db;

-- Drop tables in reverse dependency order for clean re-runs
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS Offer;
DROP TABLE IF EXISTS RoundResult;
DROP TABLE IF EXISTS Round;
DROP TABLE IF EXISTS Application;
DROP TABLE IF EXISTS JobEligibility;
DROP TABLE IF EXISTS JobPosting;
DROP TABLE IF EXISTS Coordinator;
DROP TABLE IF EXISTS CompanyLocation;
DROP TABLE IF EXISTS Company;
DROP TABLE IF EXISTS StudentSkill;
DROP TABLE IF EXISTS Skill;
DROP TABLE IF EXISTS StudentPhone;
DROP TABLE IF EXISTS Student;
DROP TABLE IF EXISTS Branch;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. Branch: Academic departments in the college
-- ----------------------------------------------------------------------------
CREATE TABLE Branch (
    branch_id   INT AUTO_INCREMENT PRIMARY KEY,
    branch_name VARCHAR(50)  NOT NULL UNIQUE,
    hod_name    VARCHAR(100) NOT NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. Student: Core student entity (3NF; branch_id references Branch)
-- ----------------------------------------------------------------------------
CREATE TABLE Student (
    usn           VARCHAR(15)  PRIMARY KEY,
    first_name    VARCHAR(50)  NOT NULL,
    last_name     VARCHAR(50)  NOT NULL,
    branch_id     INT          NOT NULL,
    cgpa          DECIMAL(4,2) NOT NULL,
    email         VARCHAR(120) NOT NULL UNIQUE,
    grad_year     SMALLINT     NOT NULL,
    placed_status ENUM('Unplaced', 'Placed') NOT NULL DEFAULT 'Unplaced',
    CONSTRAINT chk_student_cgpa
        CHECK (cgpa >= 0.00 AND cgpa <= 10.00),
    CONSTRAINT chk_student_grad_year
        CHECK (grad_year BETWEEN 2020 AND 2035),
    CONSTRAINT fk_student_branch
        FOREIGN KEY (branch_id) REFERENCES Branch(branch_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. StudentPhone: Multivalued attribute of Student (1NF decomposition)
-- ----------------------------------------------------------------------------
CREATE TABLE StudentPhone (
    usn   VARCHAR(15) NOT NULL,
    phone VARCHAR(15) NOT NULL,
    PRIMARY KEY (usn, phone),
    CONSTRAINT chk_phone_length
        CHECK (CHAR_LENGTH(phone) >= 10),
    CONSTRAINT fk_studentphone_student
        FOREIGN KEY (usn) REFERENCES Student(usn)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. Skill: Master catalog of technical and soft skills
-- ----------------------------------------------------------------------------
CREATE TABLE Skill (
    skill_id   INT AUTO_INCREMENT PRIMARY KEY,
    skill_name VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. StudentSkill: M:N relationship between Student and Skill
-- ----------------------------------------------------------------------------
CREATE TABLE StudentSkill (
    usn         VARCHAR(15) NOT NULL,
    skill_id    INT         NOT NULL,
    proficiency ENUM('Beginner', 'Intermediate', 'Advanced') NOT NULL DEFAULT 'Intermediate',
    PRIMARY KEY (usn, skill_id),
    CONSTRAINT fk_studentskill_student
        FOREIGN KEY (usn) REFERENCES Student(usn)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_studentskill_skill
        FOREIGN KEY (skill_id) REFERENCES Skill(skill_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. Company: Recruiting organizations
-- ----------------------------------------------------------------------------
CREATE TABLE Company (
    company_id INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    industry   VARCHAR(80)  NOT NULL,
    website    VARCHAR(200) NOT NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. CompanyLocation: Multivalued attribute of Company (1NF decomposition)
-- ----------------------------------------------------------------------------
CREATE TABLE CompanyLocation (
    company_id INT         NOT NULL,
    location   VARCHAR(80) NOT NULL,
    PRIMARY KEY (company_id, location),
    CONSTRAINT fk_companyloc_company
        FOREIGN KEY (company_id) REFERENCES Company(company_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. Coordinator: Placement cell officers / faculty coordinators
-- ----------------------------------------------------------------------------
CREATE TABLE Coordinator (
    coord_id INT AUTO_INCREMENT PRIMARY KEY,
    name     VARCHAR(100) NOT NULL,
    email    VARCHAR(120) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. JobPosting: Placement or Internship drive created by a Coordinator
--    Note: ctc_or_stipend stores annual CTC in LPA for Placement,
--          and monthly stipend in INR for Internship.
-- ----------------------------------------------------------------------------
CREATE TABLE JobPosting (
    job_id         INT AUTO_INCREMENT PRIMARY KEY,
    company_id     INT          NOT NULL,
    coord_id       INT          NOT NULL,
    role           VARCHAR(100) NOT NULL,
    job_type       ENUM('Placement', 'Internship') NOT NULL,
    ctc_or_stipend DECIMAL(10,2) NOT NULL,
    min_cgpa       DECIMAL(4,2)  NOT NULL,
    deadline       DATE          NOT NULL,
    status         ENUM('Open', 'Closed') NOT NULL DEFAULT 'Open',
    CONSTRAINT chk_job_ctc_positive
        CHECK (ctc_or_stipend > 0),
    CONSTRAINT chk_job_min_cgpa
        CHECK (min_cgpa >= 0.00 AND min_cgpa <= 10.00),
    CONSTRAINT fk_job_company
        FOREIGN KEY (company_id) REFERENCES Company(company_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_job_coordinator
        FOREIGN KEY (coord_id) REFERENCES Coordinator(coord_id)
        ON DELETE RESTRICT
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. JobEligibility: M:N mapping which branches may apply to a JobPosting
-- ----------------------------------------------------------------------------
CREATE TABLE JobEligibility (
    job_id    INT NOT NULL,
    branch_id INT NOT NULL,
    PRIMARY KEY (job_id, branch_id),
    CONSTRAINT fk_eligibility_job
        FOREIGN KEY (job_id) REFERENCES JobPosting(job_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_eligibility_branch
        FOREIGN KEY (branch_id) REFERENCES Branch(branch_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 11. Application: Tracks each student's application to a job posting
--     UNIQUE(usn, job_id) ensures a student can apply to a job only once.
-- ----------------------------------------------------------------------------
CREATE TABLE Application (
    app_id       INT AUTO_INCREMENT PRIMARY KEY,
    usn          VARCHAR(15) NOT NULL,
    job_id       INT         NOT NULL,
    applied_date DATE        NOT NULL,
    status       ENUM('Applied', 'Shortlisted', 'Rejected', 'Selected') NOT NULL DEFAULT 'Applied',
    CONSTRAINT uq_application_usn_job UNIQUE (usn, job_id),
    CONSTRAINT fk_application_student
        FOREIGN KEY (usn) REFERENCES Student(usn)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_application_job
        FOREIGN KEY (job_id) REFERENCES JobPosting(job_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 12. Round: WEAK ENTITY dependent on JobPosting (composite PK: job_id, round_no)
-- ----------------------------------------------------------------------------
CREATE TABLE Round (
    job_id     INT NOT NULL,
    round_no   INT NOT NULL,
    round_type ENUM('Aptitude', 'Technical', 'HR') NOT NULL,
    PRIMARY KEY (job_id, round_no),
    CONSTRAINT chk_round_no_positive
        CHECK (round_no >= 1),
    CONSTRAINT fk_round_job
        FOREIGN KEY (job_id) REFERENCES JobPosting(job_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 13. RoundResult: Evaluation outcome of an Application in a specific Round
-- ----------------------------------------------------------------------------
CREATE TABLE RoundResult (
    app_id   INT          NOT NULL,
    job_id   INT          NOT NULL,
    round_no INT          NOT NULL,
    result   ENUM('Pass', 'Fail') NOT NULL,
    score    DECIMAL(5,2) NOT NULL,
    PRIMARY KEY (app_id, job_id, round_no),
    CONSTRAINT chk_roundresult_score
        CHECK (score >= 0.00 AND score <= 100.00),
    CONSTRAINT fk_roundresult_application
        FOREIGN KEY (app_id) REFERENCES Application(app_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_roundresult_round
        FOREIGN KEY (job_id, round_no) REFERENCES Round(job_id, round_no)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 14. Offer: Job offer issued for a selected Application (1:0..1 via UNIQUE)
--     accepted: NULL = Pending, TRUE (1) = Accepted, FALSE (0) = Declined
-- ----------------------------------------------------------------------------
CREATE TABLE Offer (
    offer_id     INT AUTO_INCREMENT PRIMARY KEY,
    app_id       INT           NOT NULL UNIQUE,
    package      DECIMAL(10,2) NOT NULL,
    joining_date DATE          NOT NULL,
    accepted     BOOLEAN       NULL DEFAULT NULL,
    CONSTRAINT chk_offer_package_positive
        CHECK (package > 0),
    CONSTRAINT fk_offer_application
        FOREIGN KEY (app_id) REFERENCES Application(app_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB;
