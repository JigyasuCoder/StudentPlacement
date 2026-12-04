-- ============================================================================
-- Campus Placement & Internship Management System
-- File: features.sql
-- Description: Advanced DBMS features including Stored Function, Views,
--              Triggers (with SIGNAL SQLSTATE), Stored Procedure (atomic
--              TRANSACTION), and Performance Indexes.
-- ============================================================================

USE campus_placement_db;

-- Clean up existing routines, triggers, views, and indexes on re-run
DROP TRIGGER IF EXISTS trg_validate_application;
DROP TRIGGER IF EXISTS trg_after_offer_accepted;
DROP PROCEDURE IF EXISTS accept_offer;
DROP FUNCTION IF EXISTS get_placement_percentage;
DROP VIEW IF EXISTS placed_students_summary;
DROP VIEW IF EXISTS open_jobs_view;
DROP VIEW IF EXISTS branch_placement_stats;

-- ============================================================================
-- 1. STORED FUNCTION: get_placement_percentage(branch_id)
--    Computes the percentage of placed students in a given branch.
--    Declared DETERMINISTIC READS SQL DATA so it executes cleanly under default
--    MySQL 8 binary logging settings and can be used inside views/SELECTs.
-- ============================================================================
DELIMITER $$

CREATE FUNCTION get_placement_percentage(p_branch_id INT)
RETURNS DECIMAL(5,2)
DETERMINISTIC
READS SQL DATA
BEGIN
    DECLARE v_total INT DEFAULT 0;
    DECLARE v_placed INT DEFAULT 0;

    SELECT
        COUNT(*),
        IFNULL(SUM(CASE WHEN placed_status = 'Placed' THEN 1 ELSE 0 END), 0)
    INTO v_total, v_placed
    FROM Student
    WHERE branch_id = p_branch_id;

    IF v_total = 0 OR v_total IS NULL THEN
        RETURN 0.00;
    END IF;

    RETURN ROUND((v_placed * 100.0) / v_total, 2);
END$$

DELIMITER ;

-- ============================================================================
-- 2. VIEWS
-- ============================================================================

-- View 2a: placed_students_summary
-- Summarizes every placed student along with their accepted company offer.
CREATE OR REPLACE VIEW placed_students_summary AS
SELECT
    s.usn,
    CONCAT(s.first_name, ' ', s.last_name) AS student_name,
    b.branch_name,
    s.cgpa,
    c.name AS company_name,
    jp.role,
    jp.job_type,
    o.package AS package_lpa,
    o.joining_date
FROM Offer o
JOIN Application a ON o.app_id = a.app_id
JOIN Student s ON a.usn = s.usn
JOIN Branch b ON s.branch_id = b.branch_id
JOIN JobPosting jp ON a.job_id = jp.job_id
JOIN Company c ON jp.company_id = c.company_id
WHERE o.accepted = TRUE;

-- View 2b: open_jobs_view
-- Shows all currently open jobs whose deadline has not passed, enriched with
-- company details, locations, coordinator name, and eligible branches.
CREATE OR REPLACE VIEW open_jobs_view AS
SELECT
    jp.job_id,
    c.company_id,
    c.name AS company_name,
    c.industry,
    jp.role,
    jp.job_type,
    jp.ctc_or_stipend,
    jp.min_cgpa,
    jp.deadline,
    jp.status,
    coord.name AS coordinator_name,
    (
        SELECT GROUP_CONCAT(DISTINCT cl.location ORDER BY cl.location SEPARATOR ', ')
        FROM CompanyLocation cl
        WHERE cl.company_id = c.company_id
    ) AS locations,
    (
        SELECT GROUP_CONCAT(DISTINCT b.branch_name ORDER BY b.branch_name SEPARATOR ', ')
        FROM JobEligibility je
        JOIN Branch b ON je.branch_id = b.branch_id
        WHERE je.job_id = jp.job_id
    ) AS eligible_branches
FROM JobPosting jp
JOIN Company c ON jp.company_id = c.company_id
JOIN Coordinator coord ON jp.coord_id = coord.coord_id
WHERE jp.status = 'Open'
  AND jp.deadline >= CURDATE();

-- View 2c: branch_placement_stats
-- Aggregates branch-level placement counts, percentage (via stored function),
-- and average/max accepted packages.
CREATE OR REPLACE VIEW branch_placement_stats AS
SELECT
    b.branch_id,
    b.branch_name,
    b.hod_name,
    COUNT(DISTINCT s.usn) AS total_students,
    COUNT(DISTINCT CASE WHEN s.placed_status = 'Placed' THEN s.usn END) AS placed_students,
    get_placement_percentage(b.branch_id) AS placement_percentage,
    ROUND(AVG(CASE WHEN o.accepted = TRUE THEN o.package END), 2) AS avg_package_lpa,
    MAX(CASE WHEN o.accepted = TRUE THEN o.package END) AS max_package_lpa
FROM Branch b
LEFT JOIN Student s ON b.branch_id = s.branch_id
LEFT JOIN Application a ON s.usn = a.usn
LEFT JOIN Offer o ON a.app_id = o.app_id
GROUP BY b.branch_id, b.branch_name, b.hod_name;

-- ============================================================================
-- 3. TRIGGERS
-- ============================================================================

-- Trigger 3a: BEFORE INSERT on Application
-- Enforces three business rules at the database layer using SIGNAL SQLSTATE:
--   1. Student's CGPA must meet or exceed the job's min_cgpa.
--   2. Job deadline must not have passed (and job status must be 'Open').
--   3. Student's branch must be listed in JobEligibility for that job.
DELIMITER $$

CREATE TRIGGER trg_validate_application
BEFORE INSERT ON Application
FOR EACH ROW
BEGIN
    DECLARE v_student_cgpa DECIMAL(4,2);
    DECLARE v_branch_id    INT;
    DECLARE v_min_cgpa     DECIMAL(4,2);
    DECLARE v_deadline     DATE;
    DECLARE v_job_status   VARCHAR(20);
    DECLARE v_eligible_cnt INT DEFAULT 0;

    -- Fetch student's CGPA and branch
    SELECT cgpa, branch_id
    INTO v_student_cgpa, v_branch_id
    FROM Student
    WHERE usn = NEW.usn;

    IF v_branch_id IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Application blocked: Student record not found.';
    END IF;

    -- Fetch job's eligibility criteria and deadline
    SELECT min_cgpa, deadline, status
    INTO v_min_cgpa, v_deadline, v_job_status
    FROM JobPosting
    WHERE job_id = NEW.job_id;

    IF v_deadline IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Application blocked: Job posting not found.';
    END IF;

    -- Rule 1: CGPA threshold check
    IF v_student_cgpa < v_min_cgpa THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Application blocked: Your CGPA is below the minimum required CGPA for this role.';
    END IF;

    -- Rule 2: Deadline & open status check
    IF v_deadline < CURDATE() OR v_job_status <> 'Open' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Application blocked: The application deadline for this job has passed or the drive is closed.';
    END IF;

    -- Rule 3: Branch eligibility check
    SELECT COUNT(*)
    INTO v_eligible_cnt
    FROM JobEligibility
    WHERE job_id = NEW.job_id
      AND branch_id = v_branch_id;

    IF v_eligible_cnt = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Application blocked: Your academic branch is not eligible for this job posting.';
    END IF;
END$$

-- Trigger 3b: AFTER UPDATE on Offer
-- Automatically marks Student.placed_status = 'Placed' when an offer's
-- accepted flag transitions to TRUE.
CREATE TRIGGER trg_after_offer_accepted
AFTER UPDATE ON Offer
FOR EACH ROW
BEGIN
    IF NEW.accepted = TRUE AND (OLD.accepted IS NULL OR OLD.accepted = FALSE) THEN
        UPDATE Student s
        JOIN Application a ON s.usn = a.usn
        SET s.placed_status = 'Placed'
        WHERE a.app_id = NEW.app_id;
    END IF;
END$$

DELIMITER ;

-- ============================================================================
-- 4. STORED PROCEDURE: accept_offer(offer_id)
--    Uses an explicit ACID TRANSACTION to atomically:
--      1. Verify the target offer exists and is still eligible to be accepted.
--      2. Set accepted = TRUE on the chosen offer (which fires
--         trg_after_offer_accepted to update Student.placed_status = 'Placed').
--      3. Reject (accepted = FALSE) all other pending offers belonging to the
--         same student.
--    Rolls back completely if any error occurs.
-- ============================================================================
DELIMITER $$

CREATE PROCEDURE accept_offer(IN p_offer_id INT)
BEGIN
    DECLARE v_usn      VARCHAR(15);
    DECLARE v_accepted BOOLEAN;
    DECLARE v_already_accepted INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    -- Lock the offer row to prevent race conditions
    SELECT a.usn, o.accepted
    INTO v_usn, v_accepted
    FROM Offer o
    JOIN Application a ON o.app_id = a.app_id
    WHERE o.offer_id = p_offer_id
    FOR UPDATE;

    IF v_usn IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Offer not found.';
    END IF;

    IF v_accepted = FALSE THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'This offer was already declined and cannot be accepted.';
    END IF;

    -- Ensure the student has not already accepted a different offer
    SELECT COUNT(*)
    INTO v_already_accepted
    FROM Offer o2
    JOIN Application a2 ON o2.app_id = a2.app_id
    WHERE a2.usn = v_usn
      AND o2.accepted = TRUE
      AND o2.offer_id <> p_offer_id;

    IF v_already_accepted > 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'You have already accepted another placement offer.';
    END IF;

    -- Step 1: Accept the selected offer (fires trg_after_offer_accepted)
    UPDATE Offer
    SET accepted = TRUE
    WHERE offer_id = p_offer_id;

    -- Step 2: Atomically decline all other pending offers for this student
    UPDATE Offer o
    JOIN Application a ON o.app_id = a.app_id
    SET o.accepted = FALSE
    WHERE a.usn = v_usn
      AND o.offer_id <> p_offer_id
      AND o.accepted IS NULL;

    COMMIT;
END$$

DELIMITER ;

-- ============================================================================
-- 5. INDEXES
--    Accelerate lookups on Application(job_id) and Student(branch_id)
-- ============================================================================
CREATE INDEX idx_application_job_id ON Application(job_id);
CREATE INDEX idx_student_branch_id ON Student(branch_id);
