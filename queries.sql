-- ============================================================================
-- Campus Placement & Internship Management System
-- File: queries.sql
-- Description: 10 Analytical SQL Queries demonstrating JOINs, GROUP BY,
--              HAVING, Subqueries, Correlated Subqueries, Aggregates,
--              LEFT JOIN / NOT EXISTS, and Date Formatting in MySQL 8.
-- ============================================================================

USE campus_placement_db;

-- ----------------------------------------------------------------------------
-- Query 1: What is the placement percentage per academic branch?
-- Concepts: LEFT JOIN, GROUP BY, Conditional Aggregation (CASE WHEN)
-- ----------------------------------------------------------------------------
SELECT
    b.branch_name,
    COUNT(s.usn) AS total_students,
    SUM(CASE WHEN s.placed_status = 'Placed' THEN 1 ELSE 0 END) AS placed_students,
    ROUND(
        (SUM(CASE WHEN s.placed_status = 'Placed' THEN 1 ELSE 0 END) * 100.0)
        / NULLIF(COUNT(s.usn), 0),
        2
    ) AS placement_percentage
FROM Branch b
LEFT JOIN Student s ON b.branch_id = s.branch_id
GROUP BY b.branch_id, b.branch_name
ORDER BY placement_percentage DESC;

-- ----------------------------------------------------------------------------
-- Query 2: What are the average, maximum, and minimum packages offered per company?
-- Concepts: Multi-table INNER JOIN, Aggregate Functions (AVG, MAX, MIN, COUNT)
-- ----------------------------------------------------------------------------
SELECT
    c.name AS company_name,
    c.industry,
    COUNT(o.offer_id) AS total_offers,
    ROUND(AVG(o.package), 2) AS avg_package_lpa,
    MAX(o.package) AS max_package_lpa,
    MIN(o.package) AS min_package_lpa
FROM Company c
JOIN JobPosting jp ON c.company_id = jp.company_id
JOIN Application a ON jp.job_id = a.job_id
JOIN Offer o ON a.app_id = o.app_id
GROUP BY c.company_id, c.name, c.industry
ORDER BY avg_package_lpa DESC;

-- ----------------------------------------------------------------------------
-- Query 3: Which students have a CGPA above the overall college average but currently hold no offer?
-- Concepts: Scalar Subquery in WHERE, NOT EXISTS Subquery
-- ----------------------------------------------------------------------------
SELECT
    s.usn,
    CONCAT(s.first_name, ' ', s.last_name) AS student_name,
    b.branch_name,
    s.cgpa
FROM Student s
JOIN Branch b ON s.branch_id = b.branch_id
WHERE s.cgpa > (SELECT AVG(cgpa) FROM Student)
  AND NOT EXISTS (
      SELECT 1
      FROM Application a
      JOIN Offer o ON a.app_id = o.app_id
      WHERE a.usn = s.usn
  )
ORDER BY s.cgpa DESC;

-- ----------------------------------------------------------------------------
-- Query 4: Which companies have made more than 5 job offers?
-- Concepts: Multi-table JOIN, GROUP BY, HAVING clause
-- ----------------------------------------------------------------------------
SELECT
    c.name AS company_name,
    c.industry,
    COUNT(o.offer_id) AS offer_count,
    ROUND(AVG(o.package), 2) AS avg_package_lpa
FROM Company c
JOIN JobPosting jp ON c.company_id = jp.company_id
JOIN Application a ON jp.job_id = a.job_id
JOIN Offer o ON a.app_id = o.app_id
GROUP BY c.company_id, c.name, c.industry
HAVING COUNT(o.offer_id) > 5
ORDER BY offer_count DESC;

-- ----------------------------------------------------------------------------
-- Query 5: Which recruitment round type eliminates the most candidates?
-- Concepts: Composite Foreign Key JOIN, GROUP BY, Failure Rate Calculation
-- ----------------------------------------------------------------------------
SELECT
    r.round_type,
    COUNT(*) AS total_evaluated,
    SUM(CASE WHEN rr.result = 'Fail' THEN 1 ELSE 0 END) AS eliminated_count,
    ROUND(
        (SUM(CASE WHEN rr.result = 'Fail' THEN 1 ELSE 0 END) * 100.0)
        / NULLIF(COUNT(*), 0),
        2
    ) AS elimination_rate_pct
FROM RoundResult rr
JOIN Round r ON rr.job_id = r.job_id AND rr.round_no = r.round_no
GROUP BY r.round_type
ORDER BY eliminated_count DESC;

-- ----------------------------------------------------------------------------
-- Query 6: What are the top 10 most common skills among placed students?
-- Concepts: Many-to-Many JOIN, Filtering, GROUP BY, ORDER BY, LIMIT
-- ----------------------------------------------------------------------------
SELECT
    sk.skill_name,
    COUNT(DISTINCT ss.usn) AS placed_student_count
FROM Skill sk
JOIN StudentSkill ss ON sk.skill_id = ss.skill_id
JOIN Student s ON ss.usn = s.usn
WHERE s.placed_status = 'Placed'
GROUP BY sk.skill_id, sk.skill_name
ORDER BY placed_student_count DESC, sk.skill_name ASC
LIMIT 10;

-- ----------------------------------------------------------------------------
-- Query 7: Which students are holding multiple job offers?
-- Concepts: Multi-table JOIN, GROUP BY, HAVING COUNT > 1, GROUP_CONCAT
-- ----------------------------------------------------------------------------
SELECT
    s.usn,
    CONCAT(s.first_name, ' ', s.last_name) AS student_name,
    b.branch_name,
    s.cgpa,
    COUNT(o.offer_id) AS offer_count,
    GROUP_CONCAT(
        CONCAT(c.name, ' (', o.package, ' LPA)')
        ORDER BY o.package DESC
        SEPARATOR ', '
    ) AS offers_received
FROM Student s
JOIN Branch b ON s.branch_id = b.branch_id
JOIN Application a ON s.usn = a.usn
JOIN Offer o ON a.app_id = o.app_id
JOIN JobPosting jp ON a.job_id = jp.job_id
JOIN Company c ON jp.company_id = c.company_id
GROUP BY s.usn, s.first_name, s.last_name, b.branch_name, s.cgpa
HAVING COUNT(o.offer_id) > 1
ORDER BY offer_count DESC, s.cgpa DESC;

-- ----------------------------------------------------------------------------
-- Query 8: Which company offered the highest package in each branch?
-- Concepts: Correlated Subquery referencing outer query's branch_id
-- ----------------------------------------------------------------------------
SELECT
    b.branch_name,
    c.name AS company_name,
    jp.role,
    o.package AS highest_package_lpa
FROM Branch b
JOIN Student s ON b.branch_id = s.branch_id
JOIN Application a ON s.usn = a.usn
JOIN Offer o ON a.app_id = o.app_id
JOIN JobPosting jp ON a.job_id = jp.job_id
JOIN Company c ON jp.company_id = c.company_id
WHERE o.package = (
    SELECT MAX(o2.package)
    FROM Student s2
    JOIN Application a2 ON s2.usn = a2.usn
    JOIN Offer o2 ON a2.app_id = o2.app_id
    WHERE s2.branch_id = b.branch_id
)
GROUP BY b.branch_id, b.branch_name, c.company_id, c.name, jp.role, o.package
ORDER BY highest_package_lpa DESC;

-- ----------------------------------------------------------------------------
-- Query 9: What is the month-wise distribution of job applications?
-- Concepts: Date Formatting (DATE_FORMAT), GROUP BY chronological month
-- ----------------------------------------------------------------------------
SELECT
    DATE_FORMAT(applied_date, '%Y-%m') AS application_month,
    DATE_FORMAT(applied_date, '%b %Y') AS month_label,
    COUNT(*) AS total_applications,
    SUM(CASE WHEN status = 'Selected' THEN 1 ELSE 0 END) AS selected_count
FROM Application
GROUP BY DATE_FORMAT(applied_date, '%Y-%m'), DATE_FORMAT(applied_date, '%b %Y')
ORDER BY application_month ASC;

-- ----------------------------------------------------------------------------
-- Query 10: Which job postings currently have zero applications?
-- Concepts: LEFT JOIN with NULL check (anti-join pattern)
-- ----------------------------------------------------------------------------
SELECT
    jp.job_id,
    c.name AS company_name,
    jp.role,
    jp.job_type,
    jp.ctc_or_stipend,
    jp.min_cgpa,
    jp.deadline,
    jp.status
FROM JobPosting jp
JOIN Company c ON jp.company_id = c.company_id
LEFT JOIN Application a ON jp.job_id = a.job_id
WHERE a.app_id IS NULL
ORDER BY jp.job_id ASC;
