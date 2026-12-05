"""
Campus Placement & Internship Management System
File: app.py
Description:
    Flask web application backed exclusively by raw SQL (mysql-connector-python).
    Provides:
      - Role-based session login (Admin/Coordinator or Student)
      - Student Portal: filter open jobs (open_jobs_view), apply with live
        MySQL BEFORE INSERT trigger feedback, view round results, and accept
        offers via the atomic accept_offer() stored procedure
      - Admin Portal: CRUD for Companies, Job Postings, and Students; update
        Application statuses, record RoundResults, and issue Offers
      - Analytics Dashboard: executes the 10 queries from queries.sql and
        renders Bootstrap 5 tables + Chart.js visualizations
      - SQL Console: displays each analysis query and DBMS view side-by-side
        with its live SQL output and execution time
"""

import os
import time
from decimal import Decimal
from datetime import date, datetime
from functools import wraps

import mysql.connector
from flask import (
    Flask,
    flash,
    redirect,
    render_template,
    request,
    session,
    url_for,
)
from dotenv import load_dotenv
from werkzeug.middleware.proxy_fix import ProxyFix

from db import call_stored_proc, execute_write, get_connection, query_all, query_one
from init_db import ensure_initialized

load_dotenv()

app = Flask(__name__)
# Trust reverse-proxy headers (Railway/Render) for HTTPS scheme and host
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
# Read session signing key from environment; fall back to random in-memory bytes
app.secret_key = os.getenv("FLASK_SECRET_KEY") or os.urandom(32)


# ----------------------------------------------------------------------------
# Template Context & Formatting Helpers
# ----------------------------------------------------------------------------
@app.template_filter("fmt_pkg")
def fmt_pkg(value, job_type="Placement"):
    """Format package in LPA for Placement or INR/month for Internship."""
    if value is None:
        return "—"
    num = float(value)
    if job_type == "Internship" and num >= 1000:
        return f"₹{num:,.0f} / mo"
    return f"₹{num:.2f} LPA"


def to_json_safe(rows: list[dict]) -> list[dict]:
    """Convert Decimal and date objects in SQL rows to JSON-serializable types."""
    cleaned = []
    for row in rows:
        item = {}
        for k, v in row.items():
            if isinstance(v, Decimal):
                item[k] = float(v)
            elif isinstance(v, (date, datetime)):
                item[k] = v.isoformat()
            else:
                item[k] = v
        cleaned.append(item)
    return cleaned


# ----------------------------------------------------------------------------
# Role-Based Access Control Decorators
# ----------------------------------------------------------------------------
def login_required(view_func):
    @wraps(view_func)
    def wrapped(*args, **kwargs):
        if "role" not in session:
            flash("Please choose a role and sign in to continue.", "warning")
            return redirect(url_for("login"))
        return view_func(*args, **kwargs)

    return wrapped


def admin_required(view_func):
    @wraps(view_func)
    def wrapped(*args, **kwargs):
        if session.get("role") != "admin":
            flash("Admin / Coordinator access required for that page.", "danger")
            return redirect(url_for("login"))
        return view_func(*args, **kwargs)

    return wrapped


def student_required(view_func):
    @wraps(view_func)
    def wrapped(*args, **kwargs):
        if session.get("role") != "student" or not session.get("usn"):
            flash("Please sign in as a Student to access the Student Portal.", "danger")
            return redirect(url_for("login"))
        return view_func(*args, **kwargs)

    return wrapped


# ----------------------------------------------------------------------------
# 10 Analysis Queries Catalog (synchronized 1-to-1 with queries.sql)
# ----------------------------------------------------------------------------
ANALYSIS_QUERIES = [
    {
        "id": 1,
        "title": "Placement Percentage per Branch",
        "question": "What is the placement percentage per academic branch?",
        "concepts": ["LEFT JOIN", "GROUP BY", "CASE WHEN"],
        "sql": """SELECT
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
ORDER BY placement_percentage DESC;""",
    },
    {
        "id": 2,
        "title": "Package Statistics per Company",
        "question": "What are the average, maximum, and minimum packages offered per company?",
        "concepts": ["Multi-table JOIN", "AVG / MAX / MIN", "GROUP BY"],
        "sql": """SELECT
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
ORDER BY avg_package_lpa DESC;""",
    },
    {
        "id": 3,
        "title": "Above-Average CGPA Students Without Offers",
        "question": "Which students have a CGPA above the overall college average but currently hold no offer?",
        "concepts": ["Scalar Subquery", "NOT EXISTS"],
        "sql": """SELECT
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
ORDER BY s.cgpa DESC;""",
    },
    {
        "id": 4,
        "title": "Mass Recruiters (> 5 Offers)",
        "question": "Which companies have made more than 5 job offers?",
        "concepts": ["GROUP BY", "HAVING COUNT > 5"],
        "sql": """SELECT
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
ORDER BY offer_count DESC;""",
    },
    {
        "id": 5,
        "title": "Round Elimination Funnel",
        "question": "Which recruitment round type eliminates the most candidates?",
        "concepts": ["Composite FK JOIN", "GROUP BY", "Aggregates"],
        "sql": """SELECT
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
ORDER BY eliminated_count DESC;""",
    },
    {
        "id": 6,
        "title": "Top 10 Skills Among Placed Students",
        "question": "What are the top 10 most common skills among placed students?",
        "concepts": ["M:N JOIN", "GROUP BY", "LIMIT 10"],
        "sql": """SELECT
    sk.skill_name,
    COUNT(DISTINCT ss.usn) AS placed_student_count
FROM Skill sk
JOIN StudentSkill ss ON sk.skill_id = ss.skill_id
JOIN Student s ON ss.usn = s.usn
WHERE s.placed_status = 'Placed'
GROUP BY sk.skill_id, sk.skill_name
ORDER BY placed_student_count DESC, sk.skill_name ASC
LIMIT 10;""",
    },
    {
        "id": 7,
        "title": "Students Holding Multiple Offers",
        "question": "Which students are holding multiple job offers?",
        "concepts": ["HAVING COUNT > 1", "GROUP_CONCAT"],
        "sql": """SELECT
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
ORDER BY offer_count DESC, s.cgpa DESC;""",
    },
    {
        "id": 8,
        "title": "Highest-Paying Company per Branch",
        "question": "Which company offered the highest package in each branch?",
        "concepts": ["Correlated Subquery", "MAX()"],
        "sql": """SELECT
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
ORDER BY highest_package_lpa DESC;""",
    },
    {
        "id": 9,
        "title": "Month-wise Application Volume",
        "question": "What is the month-wise distribution of job applications?",
        "concepts": ["DATE_FORMAT", "Chronological GROUP BY"],
        "sql": """SELECT
    DATE_FORMAT(applied_date, '%Y-%m') AS application_month,
    DATE_FORMAT(applied_date, '%b %Y') AS month_label,
    COUNT(*) AS total_applications,
    SUM(CASE WHEN status = 'Selected' THEN 1 ELSE 0 END) AS selected_count
FROM Application
GROUP BY DATE_FORMAT(applied_date, '%Y-%m'), DATE_FORMAT(applied_date, '%b %Y')
ORDER BY application_month ASC;""",
    },
    {
        "id": 10,
        "title": "Jobs with Zero Applications",
        "question": "Which job postings currently have zero applications?",
        "concepts": ["LEFT JOIN", "IS NULL Anti-Join"],
        "sql": """SELECT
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
ORDER BY jp.job_id ASC;""",
    },
]

DBMS_VIEWS = [
    {
        "name": "placed_students_summary",
        "description": "Students whose accepted offer has confirmed placement.",
        "sql": "SELECT * FROM placed_students_summary ORDER BY package_lpa DESC LIMIT 20;",
    },
    {
        "name": "open_jobs_view",
        "description": "Active drives with upcoming deadlines, locations, and eligible branches.",
        "sql": "SELECT job_id, company_name, role, job_type, ctc_or_stipend, min_cgpa, deadline, eligible_branches FROM open_jobs_view ORDER BY deadline ASC;",
    },
    {
        "name": "branch_placement_stats",
        "description": "Branch-level counts and placement % computed via get_placement_percentage().",
        "sql": "SELECT * FROM branch_placement_stats ORDER BY placement_percentage DESC;",
    },
]


# ----------------------------------------------------------------------------
# Authentication Routes
# ----------------------------------------------------------------------------
@app.route("/")
def index():
    if session.get("role") == "admin":
        return redirect(url_for("admin_dashboard"))
    if session.get("role") == "student":
        return redirect(url_for("student_dashboard"))
    return redirect(url_for("login"))


@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        role = request.form.get("role", "").strip()

        if role == "admin":
            coord_id = request.form.get("coord_id", "").strip()
            coord = query_one(
                "SELECT coord_id, name, email FROM Coordinator WHERE coord_id = %s",
                (coord_id,),
            )
            if not coord:
                flash("Please select a valid Placement Coordinator.", "danger")
                return redirect(url_for("login"))

            session.clear()
            session["role"] = "admin"
            session["coord_id"] = coord["coord_id"]
            session["user_name"] = coord["name"]
            flash(f"Signed in as Placement Coordinator: {coord['name']}", "success")
            return redirect(url_for("admin_dashboard"))

        if role == "student":
            usn = request.form.get("usn", "").strip().upper()
            student = query_one(
                """SELECT s.usn, s.first_name, s.last_name, s.branch_id, b.branch_name,
                          s.cgpa, s.placed_status
                   FROM Student s
                   JOIN Branch b ON s.branch_id = b.branch_id
                   WHERE s.usn = %s""",
                (usn,),
            )
            if not student:
                flash(f"No student found with USN '{usn}'.", "danger")
                return redirect(url_for("login"))

            session.clear()
            session["role"] = "student"
            session["usn"] = student["usn"]
            session["branch_id"] = student["branch_id"]
            session["user_name"] = f"{student['first_name']} {student['last_name']}"
            flash(
                f"Signed in as {session['user_name']} ({student['usn']} • {student['branch_name']})",
                "success",
            )
            return redirect(url_for("student_dashboard"))

        flash("Invalid role selected.", "danger")
        return redirect(url_for("login"))

    # GET: fetch sample coordinators and students for quick login selector
    coordinators = []
    sample_students = []
    db_error = None
    try:
        coordinators = query_all("SELECT coord_id, name, email FROM Coordinator ORDER BY coord_id")
        sample_students = query_all(
            """SELECT s.usn, s.first_name, s.last_name, b.branch_name, s.cgpa, s.placed_status,
                      (SELECT COUNT(*) FROM Offer o
                       JOIN Application a ON o.app_id = a.app_id
                       WHERE a.usn = s.usn AND o.accepted IS NULL) AS pending_offers
               FROM Student s
               JOIN Branch b ON s.branch_id = b.branch_id
               ORDER BY pending_offers DESC, s.cgpa DESC
               LIMIT 25"""
        )
    except mysql.connector.Error as err:
        if err.errno in (1049, 1146):
            try:
                ensure_initialized(force=False)
                coordinators = query_all("SELECT coord_id, name, email FROM Coordinator ORDER BY coord_id")
                sample_students = query_all(
                    """SELECT s.usn, s.first_name, s.last_name, b.branch_name, s.cgpa, s.placed_status,
                              (SELECT COUNT(*) FROM Offer o
                               JOIN Application a ON o.app_id = a.app_id
                               WHERE a.usn = s.usn AND o.accepted IS NULL) AS pending_offers
                       FROM Student s
                       JOIN Branch b ON s.branch_id = b.branch_id
                       ORDER BY pending_offers DESC, s.cgpa DESC
                       LIMIT 25"""
                )
            except mysql.connector.Error as init_err:
                db_error = str(init_err)
        else:
            db_error = str(err)

    return render_template(
        "login.html",
        coordinators=coordinators,
        sample_students=sample_students,
        db_error=db_error,
    )


@app.route("/logout")
def logout():
    session.clear()
    flash("You have been signed out.", "info")
    return redirect(url_for("login"))


# ----------------------------------------------------------------------------
# Student Portal Routes
# ----------------------------------------------------------------------------
@app.route("/student/dashboard")
@student_required
def student_dashboard():
    usn = session["usn"]
    student = query_one(
        """SELECT s.*, b.branch_name,
                  (SELECT GROUP_CONCAT(sk.skill_name ORDER BY sk.skill_name SEPARATOR ', ')
                   FROM StudentSkill ss
                   JOIN Skill sk ON ss.skill_id = sk.skill_id
                   WHERE ss.usn = s.usn) AS skills
           FROM Student s
           JOIN Branch b ON s.branch_id = b.branch_id
           WHERE s.usn = %s""",
        (usn,),
    )

    job_type = request.args.get("job_type", "All")
    min_package_raw = request.args.get("min_package", "").strip()
    eligible_only = request.args.get("eligible_only") == "1"
    search_q = request.args.get("q", "").strip()

    sql = """
        SELECT
            v.*,
            CASE WHEN EXISTS (
                SELECT 1 FROM JobEligibility je
                WHERE je.job_id = v.job_id AND je.branch_id = %s
            ) THEN 1 ELSE 0 END AS branch_ok,
            CASE WHEN %s >= v.min_cgpa THEN 1 ELSE 0 END AS cgpa_ok,
            (SELECT a.status FROM Application a
             WHERE a.job_id = v.job_id AND a.usn = %s LIMIT 1) AS my_app_status
        FROM open_jobs_view v
        WHERE 1=1
    """
    params = [student["branch_id"], student["cgpa"], usn]

    if job_type in ("Placement", "Internship"):
        sql += " AND v.job_type = %s"
        params.append(job_type)

    if min_package_raw:
        try:
            min_pkg = float(min_package_raw)
            sql += """ AND (
                CASE
                    WHEN v.job_type = 'Placement' THEN v.ctc_or_stipend
                    ELSE (v.ctc_or_stipend * 12.0 / 100000.0)
                END
            ) >= %s"""
            params.append(min_pkg)
        except ValueError:
            flash("Invalid minimum package filter ignored.", "warning")

    if eligible_only:
        sql += """ AND %s >= v.min_cgpa
                   AND EXISTS (
                       SELECT 1 FROM JobEligibility je
                       WHERE je.job_id = v.job_id AND je.branch_id = %s
                   )"""
        params.extend([student["cgpa"], student["branch_id"]])

    if search_q:
        like_pat = f"%{search_q}%"
        sql += " AND (v.company_name LIKE %s OR v.role LIKE %s OR v.industry LIKE %s)"
        params.extend([like_pat, like_pat, like_pat])

    sql += " ORDER BY v.deadline ASC, v.job_id ASC"
    open_jobs = query_all(sql, tuple(params))

    # Also fetch up to 2 closed/expired drives so student can optionally test the deadline trigger
    closed_jobs = query_all(
        """SELECT jp.job_id, c.name AS company_name, jp.role, jp.job_type,
                  jp.ctc_or_stipend, jp.min_cgpa, jp.deadline, jp.status
           FROM JobPosting jp
           JOIN Company c ON jp.company_id = c.company_id
           WHERE jp.status = 'Closed' OR jp.deadline < CURDATE()
           ORDER BY jp.deadline DESC
           LIMIT 3"""
    )

    counts = query_one(
        """SELECT
               (SELECT COUNT(*) FROM Application WHERE usn = %s) AS total_apps,
               (SELECT COUNT(*) FROM Application WHERE usn = %s AND status = 'Shortlisted') AS shortlisted_apps,
               (SELECT COUNT(*) FROM Offer o
                JOIN Application a ON o.app_id = a.app_id
                WHERE a.usn = %s AND o.accepted IS NULL) AS pending_offers""",
        (usn, usn, usn),
    )

    return render_template(
        "student_dashboard.html",
        student=student,
        open_jobs=open_jobs,
        closed_jobs=closed_jobs,
        counts=counts,
        filters={
            "job_type": job_type,
            "min_package": min_package_raw,
            "eligible_only": eligible_only,
            "q": search_q,
        },
    )


@app.route("/student/apply/<int:job_id>", methods=["POST"])
@student_required
def student_apply(job_id: int):
    usn = session["usn"]
    try:
        execute_write(
            """INSERT INTO Application (usn, job_id, applied_date, status)
               VALUES (%s, %s, CURDATE(), 'Applied')""",
            (usn, job_id),
        )
        flash("Application submitted successfully!", "success")
    except mysql.connector.Error as err:
        # Surface MySQL trigger (SIGNAL SQLSTATE '45000') or duplicate key (1062) cleanly
        if err.errno == 1062:
            flash("You have already applied to this job posting.", "warning")
        else:
            flash(f"MySQL Trigger / Constraint Blocked Application: {err.msg}", "danger")
    return redirect(url_for("student_dashboard"))


@app.route("/student/applications")
@student_required
def student_applications():
    usn = session["usn"]
    apps = query_all(
        """SELECT a.app_id, a.job_id, a.applied_date, a.status,
                  c.name AS company_name, jp.role, jp.job_type,
                  jp.ctc_or_stipend, jp.min_cgpa, jp.deadline
           FROM Application a
           JOIN JobPosting jp ON a.job_id = jp.job_id
           JOIN Company c ON jp.company_id = c.company_id
           WHERE a.usn = %s
           ORDER BY a.applied_date DESC, a.app_id DESC""",
        (usn,),
    )

    # Attach round results for each application using parameterized query
    for app_row in apps:
        app_row["rounds"] = query_all(
            """SELECT r.round_no, r.round_type, rr.result, rr.score
               FROM Round r
               LEFT JOIN RoundResult rr
                 ON r.job_id = rr.job_id AND r.round_no = rr.round_no AND rr.app_id = %s
               WHERE r.job_id = %s
               ORDER BY r.round_no ASC""",
            (app_row["app_id"], app_row["job_id"]),
        )

    return render_template("student_applications.html", applications=apps)


@app.route("/student/offers")
@student_required
def student_offers():
    usn = session["usn"]
    offers = query_all(
        """SELECT o.offer_id, o.package, o.joining_date, o.accepted,
                  a.app_id, jp.role, jp.job_type, c.name AS company_name, c.industry
           FROM Offer o
           JOIN Application a ON o.app_id = a.app_id
           JOIN JobPosting jp ON a.job_id = jp.job_id
           JOIN Company c ON jp.company_id = c.company_id
           WHERE a.usn = %s
           ORDER BY o.accepted IS NULL DESC, o.package DESC""",
        (usn,),
    )
    return render_template("student_offers.html", offers=offers)


@app.route("/student/offers/<int:offer_id>/accept", methods=["POST"])
@student_required
def student_accept_offer(offer_id: int):
    usn = session["usn"]
    # Verify offer ownership on server before calling stored procedure
    owned = query_one(
        """SELECT o.offer_id
           FROM Offer o
           JOIN Application a ON o.app_id = a.app_id
           WHERE o.offer_id = %s AND a.usn = %s""",
        (offer_id, usn),
    )
    if not owned:
        flash("Offer not found or does not belong to your account.", "danger")
        return redirect(url_for("student_offers"))

    try:
        call_stored_proc("accept_offer", (offer_id,))
        flash(
            "Offer accepted! Transaction committed: your other pending offers were atomically declined and your status is now Placed.",
            "success",
        )
    except mysql.connector.Error as err:
        flash(f"Could not accept offer: {err.msg}", "danger")

    return redirect(url_for("student_offers"))


# ----------------------------------------------------------------------------
# Admin / Coordinator Portal Routes
# ----------------------------------------------------------------------------
@app.route("/admin/dashboard")
@admin_required
def admin_dashboard():
    kpis = query_one(
        """SELECT
               (SELECT COUNT(*) FROM Student) AS total_students,
               (SELECT COUNT(*) FROM Student WHERE placed_status = 'Placed') AS placed_students,
               (SELECT COUNT(*) FROM Company) AS total_companies,
               (SELECT COUNT(*) FROM open_jobs_view) AS open_jobs,
               (SELECT COUNT(*) FROM Application) AS total_applications,
               (SELECT COUNT(*) FROM Offer) AS total_offers,
               (SELECT ROUND(MAX(package), 2) FROM Offer) AS highest_package"""
    )
    branch_stats = query_all("SELECT * FROM branch_placement_stats ORDER BY placement_percentage DESC")
    recent_placed = query_all("SELECT * FROM placed_students_summary ORDER BY package_lpa DESC LIMIT 8")
    return render_template(
        "admin_dashboard.html",
        kpis=kpis,
        branch_stats=branch_stats,
        recent_placed=recent_placed,
    )


# --- Admin: Companies CRUD ---
@app.route("/admin/companies", methods=["GET", "POST"])
@admin_required
def admin_companies():
    if request.method == "POST":
        action = request.form.get("action", "create")
        if action == "create":
            name = request.form.get("name", "").strip()
            industry = request.form.get("industry", "").strip()
            website = request.form.get("website", "").strip()
            locations_raw = request.form.get("locations", "").strip()

            if not name or not industry or not website:
                flash("Company name, industry, and website are required.", "danger")
                return redirect(url_for("admin_companies"))

            conn = get_connection()
            cursor = conn.cursor()
            try:
                cursor.execute(
                    "INSERT INTO Company (name, industry, website) VALUES (%s, %s, %s)",
                    (name, industry, website),
                )
                company_id = cursor.lastrowid
                locations = [loc.strip() for loc in locations_raw.split(",") if loc.strip()]
                for loc in locations:
                    cursor.execute(
                        "INSERT INTO CompanyLocation (company_id, location) VALUES (%s, %s)",
                        (company_id, loc),
                    )
                conn.commit()
                flash(f"Company '{name}' added successfully.", "success")
            except mysql.connector.Error as err:
                conn.rollback()
                flash(f"Error adding company: {err.msg}", "danger")
            finally:
                cursor.close()
                conn.close()
            return redirect(url_for("admin_companies"))

        if action == "update":
            company_id = request.form.get("company_id")
            name = request.form.get("name", "").strip()
            industry = request.form.get("industry", "").strip()
            website = request.form.get("website", "").strip()
            locations_raw = request.form.get("locations", "").strip()
            conn = get_connection()
            cursor = conn.cursor()
            try:
                cursor.execute(
                    "UPDATE Company SET name = %s, industry = %s, website = %s WHERE company_id = %s",
                    (name, industry, website, company_id),
                )
                cursor.execute("DELETE FROM CompanyLocation WHERE company_id = %s", (company_id,))
                for loc in [l.strip() for l in locations_raw.split(",") if l.strip()]:
                    cursor.execute(
                        "INSERT INTO CompanyLocation (company_id, location) VALUES (%s, %s)",
                        (company_id, loc),
                    )
                conn.commit()
                flash(f"Updated company '{name}'.", "success")
            except mysql.connector.Error as err:
                conn.rollback()
                flash(f"Error updating company: {err.msg}", "danger")
            finally:
                cursor.close()
                conn.close()
            return redirect(url_for("admin_companies"))

    companies = query_all(
        """SELECT c.company_id, c.name, c.industry, c.website,
                  GROUP_CONCAT(DISTINCT cl.location ORDER BY cl.location SEPARATOR ', ') AS locations,
                  COUNT(DISTINCT jp.job_id) AS job_count
           FROM Company c
           LEFT JOIN CompanyLocation cl ON c.company_id = cl.company_id
           LEFT JOIN JobPosting jp ON c.company_id = jp.company_id
           GROUP BY c.company_id, c.name, c.industry, c.website
           ORDER BY c.company_id DESC"""
    )
    return render_template("admin_companies.html", companies=companies)


@app.route("/admin/companies/<int:company_id>/delete", methods=["POST"])
@admin_required
def admin_delete_company(company_id: int):
    try:
        execute_write("DELETE FROM Company WHERE company_id = %s", (company_id,))
        flash("Company deleted.", "info")
    except mysql.connector.Error as err:
        flash(f"Could not delete company: {err.msg}", "danger")
    return redirect(url_for("admin_companies"))


# --- Admin: Job Postings CRUD ---
@app.route("/admin/jobs", methods=["GET", "POST"])
@admin_required
def admin_jobs():
    if request.method == "POST":
        action = request.form.get("action", "create")

        if action == "create":
            company_id = request.form.get("company_id")
            coord_id = request.form.get("coord_id") or session.get("coord_id")
            role = request.form.get("role", "").strip()
            job_type = request.form.get("job_type", "Placement")
            ctc = request.form.get("ctc_or_stipend")
            min_cgpa = request.form.get("min_cgpa")
            deadline = request.form.get("deadline")
            branch_ids = request.form.getlist("branch_ids")

            if not role or not branch_ids:
                flash("Role and at least one eligible branch are required.", "danger")
                return redirect(url_for("admin_jobs"))

            conn = get_connection()
            cursor = conn.cursor()
            try:
                cursor.execute(
                    """INSERT INTO JobPosting
                       (company_id, coord_id, role, job_type, ctc_or_stipend, min_cgpa, deadline, status)
                       VALUES (%s, %s, %s, %s, %s, %s, %s, 'Open')""",
                    (company_id, coord_id, role, job_type, ctc, min_cgpa, deadline),
                )
                job_id = cursor.lastrowid
                for bid in branch_ids:
                    cursor.execute(
                        "INSERT INTO JobEligibility (job_id, branch_id) VALUES (%s, %s)",
                        (job_id, bid),
                    )
                # Create default weak-entity recruitment rounds
                for rno, rtype in [(1, "Aptitude"), (2, "Technical"), (3, "HR")]:
                    cursor.execute(
                        "INSERT INTO Round (job_id, round_no, round_type) VALUES (%s, %s, %s)",
                        (job_id, rno, rtype),
                    )
                conn.commit()
                flash(f"Job posting '{role}' created with 3 recruitment rounds.", "success")
            except mysql.connector.Error as err:
                conn.rollback()
                flash(f"Error creating job posting: {err.msg}", "danger")
            finally:
                cursor.close()
                conn.close()
            return redirect(url_for("admin_jobs"))

        if action == "update":
            job_id = request.form.get("job_id")
            role = request.form.get("role", "").strip()
            ctc = request.form.get("ctc_or_stipend")
            min_cgpa = request.form.get("min_cgpa")
            deadline = request.form.get("deadline")
            status = request.form.get("status", "Open")
            try:
                execute_write(
                    """UPDATE JobPosting
                       SET role = %s, ctc_or_stipend = %s, min_cgpa = %s, deadline = %s, status = %s
                       WHERE job_id = %s""",
                    (role, ctc, min_cgpa, deadline, status, job_id),
                )
                flash(f"Updated job posting #{job_id}.", "success")
            except mysql.connector.Error as err:
                flash(f"Error updating job: {err.msg}", "danger")
            return redirect(url_for("admin_jobs"))

    jobs = query_all(
        """SELECT jp.*, c.name AS company_name, coord.name AS coordinator_name,
                  (SELECT GROUP_CONCAT(b.branch_name ORDER BY b.branch_name SEPARATOR ', ')
                   FROM JobEligibility je JOIN Branch b ON je.branch_id = b.branch_id
                   WHERE je.job_id = jp.job_id) AS eligible_branches,
                  (SELECT COUNT(*) FROM Application a WHERE a.job_id = jp.job_id) AS app_count
           FROM JobPosting jp
           JOIN Company c ON jp.company_id = c.company_id
           JOIN Coordinator coord ON jp.coord_id = coord.coord_id
           ORDER BY jp.job_id DESC"""
    )
    companies = query_all("SELECT company_id, name FROM Company ORDER BY name")
    coordinators = query_all("SELECT coord_id, name FROM Coordinator ORDER BY name")
    branches = query_all("SELECT branch_id, branch_name FROM Branch ORDER BY branch_id")
    return render_template(
        "admin_jobs.html",
        jobs=jobs,
        companies=companies,
        coordinators=coordinators,
        branches=branches,
    )


@app.route("/admin/jobs/<int:job_id>/delete", methods=["POST"])
@admin_required
def admin_delete_job(job_id: int):
    try:
        execute_write("DELETE FROM JobPosting WHERE job_id = %s", (job_id,))
        flash(f"Job posting #{job_id} deleted.", "info")
    except mysql.connector.Error as err:
        flash(f"Could not delete job posting: {err.msg}", "danger")
    return redirect(url_for("admin_jobs"))


# --- Admin: Students CRUD ---
@app.route("/admin/students", methods=["GET", "POST"])
@admin_required
def admin_students():
    if request.method == "POST":
        action = request.form.get("action", "create")

        if action == "create":
            usn = request.form.get("usn", "").strip().upper()
            first_name = request.form.get("first_name", "").strip()
            last_name = request.form.get("last_name", "").strip()
            branch_id = request.form.get("branch_id")
            cgpa = request.form.get("cgpa")
            email = request.form.get("email", "").strip()
            grad_year = request.form.get("grad_year", "2026")
            phone = request.form.get("phone", "").strip()
            skill_ids = request.form.getlist("skill_ids")

            conn = get_connection()
            cursor = conn.cursor()
            try:
                cursor.execute(
                    """INSERT INTO Student (usn, first_name, last_name, branch_id, cgpa, email, grad_year, placed_status)
                       VALUES (%s, %s, %s, %s, %s, %s, %s, 'Unplaced')""",
                    (usn, first_name, last_name, branch_id, cgpa, email, grad_year),
                )
                if phone:
                    cursor.execute(
                        "INSERT INTO StudentPhone (usn, phone) VALUES (%s, %s)",
                        (usn, phone),
                    )
                for sid in skill_ids:
                    cursor.execute(
                        "INSERT INTO StudentSkill (usn, skill_id, proficiency) VALUES (%s, %s, 'Intermediate')",
                        (usn, sid),
                    )
                conn.commit()
                flash(f"Student {usn} added successfully.", "success")
            except mysql.connector.Error as err:
                conn.rollback()
                flash(f"Error adding student: {err.msg}", "danger")
            finally:
                cursor.close()
                conn.close()
            return redirect(url_for("admin_students"))

        if action == "update":
            usn = request.form.get("usn", "").strip().upper()
            first_name = request.form.get("first_name", "").strip()
            last_name = request.form.get("last_name", "").strip()
            branch_id = request.form.get("branch_id")
            cgpa = request.form.get("cgpa")
            placed_status = request.form.get("placed_status", "Unplaced")
            try:
                execute_write(
                    """UPDATE Student
                       SET first_name = %s, last_name = %s, branch_id = %s, cgpa = %s, placed_status = %s
                       WHERE usn = %s""",
                    (first_name, last_name, branch_id, cgpa, placed_status, usn),
                )
                flash(f"Student {usn} updated.", "success")
            except mysql.connector.Error as err:
                flash(f"Error updating student: {err.msg}", "danger")
            return redirect(url_for("admin_students"))

    branch_filter = request.args.get("branch_id", "").strip()
    status_filter = request.args.get("placed_status", "").strip()
    search_q = request.args.get("q", "").strip()

    sql = """
        SELECT s.*, b.branch_name,
               (SELECT GROUP_CONCAT(sp.phone SEPARATOR ', ')
                FROM StudentPhone sp WHERE sp.usn = s.usn) AS phones,
               (SELECT GROUP_CONCAT(sk.skill_name ORDER BY sk.skill_name SEPARATOR ', ')
                FROM StudentSkill ss JOIN Skill sk ON ss.skill_id = sk.skill_id
                WHERE ss.usn = s.usn) AS skills
        FROM Student s
        JOIN Branch b ON s.branch_id = b.branch_id
        WHERE 1=1
    """
    params = []
    if branch_filter:
        sql += " AND s.branch_id = %s"
        params.append(branch_filter)
    if status_filter in ("Placed", "Unplaced"):
        sql += " AND s.placed_status = %s"
        params.append(status_filter)
    if search_q:
        pat = f"%{search_q}%"
        sql += " AND (s.usn LIKE %s OR s.first_name LIKE %s OR s.last_name LIKE %s)"
        params.extend([pat, pat, pat])
    sql += " ORDER BY s.usn ASC"

    students = query_all(sql, tuple(params))
    branches = query_all("SELECT branch_id, branch_name FROM Branch ORDER BY branch_id")
    skills = query_all("SELECT skill_id, skill_name FROM Skill ORDER BY skill_name")
    return render_template(
        "admin_students.html",
        students=students,
        branches=branches,
        skills=skills,
        filters={"branch_id": branch_filter, "placed_status": status_filter, "q": search_q},
    )


@app.route("/admin/students/<usn>/delete", methods=["POST"])
@admin_required
def admin_delete_student(usn: str):
    try:
        execute_write("DELETE FROM Student WHERE usn = %s", (usn,))
        flash(f"Student {usn} deleted.", "info")
    except mysql.connector.Error as err:
        flash(f"Error deleting student: {err.msg}", "danger")
    return redirect(url_for("admin_students"))


# --- Admin: Applications, Round Results & Issuing Offers ---
@app.route("/admin/applications", methods=["GET"])
@admin_required
def admin_applications():
    job_filter = request.args.get("job_id", "").strip()
    status_filter = request.args.get("status", "").strip()

    sql = """
        SELECT a.app_id, a.usn, a.job_id, a.applied_date, a.status,
               CONCAT(s.first_name, ' ', s.last_name) AS student_name,
               s.cgpa, b.branch_name,
               c.name AS company_name, jp.role, jp.job_type, jp.ctc_or_stipend,
               o.offer_id, o.package AS offer_package, o.accepted AS offer_accepted
        FROM Application a
        JOIN Student s ON a.usn = s.usn
        JOIN Branch b ON s.branch_id = b.branch_id
        JOIN JobPosting jp ON a.job_id = jp.job_id
        JOIN Company c ON jp.company_id = c.company_id
        LEFT JOIN Offer o ON a.app_id = o.app_id
        WHERE 1=1
    """
    params = []
    if job_filter:
        sql += " AND a.job_id = %s"
        params.append(job_filter)
    if status_filter in ("Applied", "Shortlisted", "Rejected", "Selected"):
        sql += " AND a.status = %s"
        params.append(status_filter)
    sql += " ORDER BY a.app_id DESC LIMIT 120"

    applications = query_all(sql, tuple(params))
    for app_row in applications:
        app_row["rounds"] = query_all(
            """SELECT r.round_no, r.round_type, rr.result, rr.score
               FROM Round r
               LEFT JOIN RoundResult rr
                 ON r.job_id = rr.job_id AND r.round_no = rr.round_no AND rr.app_id = %s
               WHERE r.job_id = %s
               ORDER BY r.round_no ASC""",
            (app_row["app_id"], app_row["job_id"]),
        )

    jobs = query_all(
        """SELECT jp.job_id, c.name AS company_name, jp.role
           FROM JobPosting jp JOIN Company c ON jp.company_id = c.company_id
           ORDER BY c.name, jp.role"""
    )
    return render_template(
        "admin_applications.html",
        applications=applications,
        jobs=jobs,
        filters={"job_id": job_filter, "status": status_filter},
    )


@app.route("/admin/applications/<int:app_id>/status", methods=["POST"])
@admin_required
def admin_update_app_status(app_id: int):
    new_status = request.form.get("status", "")
    if new_status not in ("Applied", "Shortlisted", "Rejected", "Selected"):
        flash("Invalid application status.", "danger")
        return redirect(url_for("admin_applications"))
    try:
        execute_write("UPDATE Application SET status = %s WHERE app_id = %s", (new_status, app_id))
        flash(f"Application #{app_id} status updated to {new_status}.", "success")
    except mysql.connector.Error as err:
        flash(f"Error updating status: {err.msg}", "danger")
    return redirect(request.referrer or url_for("admin_applications"))


@app.route("/admin/applications/<int:app_id>/round-result", methods=["POST"])
@admin_required
def admin_save_round_result(app_id: int):
    job_id = request.form.get("job_id")
    round_no = request.form.get("round_no")
    result = request.form.get("result")
    score = request.form.get("score")

    if result not in ("Pass", "Fail"):
        flash("Invalid round result.", "danger")
        return redirect(url_for("admin_applications"))

    try:
        execute_write(
            """INSERT INTO RoundResult (app_id, job_id, round_no, result, score)
               VALUES (%s, %s, %s, %s, %s)
               ON DUPLICATE KEY UPDATE result = VALUES(result), score = VALUES(score)""",
            (app_id, job_id, round_no, result, score),
        )
        flash(f"Saved Round {round_no} result ({result}, score {score}) for Application #{app_id}.", "success")
    except mysql.connector.Error as err:
        flash(f"Error saving round result: {err.msg}", "danger")
    return redirect(request.referrer or url_for("admin_applications"))


@app.route("/admin/applications/<int:app_id>/issue-offer", methods=["POST"])
@admin_required
def admin_issue_offer(app_id: int):
    package = request.form.get("package")
    joining_date = request.form.get("joining_date")

    conn = get_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO Offer (app_id, package, joining_date, accepted) VALUES (%s, %s, %s, NULL)",
            (app_id, package, joining_date),
        )
        cursor.execute(
            "UPDATE Application SET status = 'Selected' WHERE app_id = %s",
            (app_id,),
        )
        conn.commit()
        flash(f"Offer of ₹{package} LPA issued for Application #{app_id} (status set to Selected).", "success")
    except mysql.connector.Error as err:
        conn.rollback()
        flash(f"Could not issue offer: {err.msg}", "danger")
    finally:
        cursor.close()
        conn.close()
    return redirect(request.referrer or url_for("admin_applications"))


# ----------------------------------------------------------------------------
# Analytics Dashboard & SQL Console
# ----------------------------------------------------------------------------
def run_analysis_queries():
    """Execute all 10 queries from queries.sql and capture rows + timing."""
    results = []
    for q in ANALYSIS_QUERIES:
        t0 = time.perf_counter()
        rows = query_all(q["sql"])
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        columns = list(rows[0].keys()) if rows else []
        results.append(
            {
                **q,
                "rows": rows,
                "json_rows": to_json_safe(rows),
                "columns": columns,
                "row_count": len(rows),
                "elapsed_ms": elapsed_ms,
            }
        )
    return results


@app.route("/analytics")
@login_required
def analytics():
    query_results = run_analysis_queries()
    chart_payload = {
        "branch_placement": query_results[0]["json_rows"],
        "company_packages": query_results[1]["json_rows"][:10],
        "round_elimination": query_results[4]["json_rows"],
        "top_skills": query_results[5]["json_rows"],
        "monthly_apps": query_results[8]["json_rows"],
    }
    return render_template(
        "analytics.html",
        query_results=query_results,
        chart_payload=chart_payload,
    )


@app.route("/sql-console")
@login_required
def sql_console():
    query_results = run_analysis_queries()
    view_results = []
    for v in DBMS_VIEWS:
        t0 = time.perf_counter()
        rows = query_all(v["sql"])
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
        view_results.append(
            {
                **v,
                "rows": rows,
                "columns": list(rows[0].keys()) if rows else [],
                "row_count": len(rows),
                "elapsed_ms": elapsed_ms,
            }
        )
    return render_template(
        "sql_console.html",
        query_results=query_results,
        view_results=view_results,
    )


if __name__ == "__main__":
    port = int(os.getenv("PORT", "5000"))
    debug = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(debug=debug, host="0.0.0.0", port=port)
