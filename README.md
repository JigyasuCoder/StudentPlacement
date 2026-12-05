# Campus Placement & Internship Management System

A full-stack **DBMS Micro Project** built for a 3rd-semester engineering course using **MySQL 8**, **Python Flask** with `mysql-connector-python` (**raw parameterized SQL only — no ORM**), **Bootstrap 5**, **vanilla JavaScript**, and **Chart.js**.

---

## Project Folder Structure

```text
.
├── app.py                     # Flask application routes, role sessions, raw SQL execution
├── db.py                      # MySQL 8 connection pool and parameterized query helpers
├── schema.sql                 # 3NF database schema (14 tables, PK/FK/CHECK/UNIQUE, weak entity)
├── features.sql               # Views, Triggers (SIGNAL SQLSTATE), Stored Procedure & Function, Indexes
├── seed.sql                   # 100 students, 18 companies, 34 jobs, 401 apps, 502 round results, 54 offers
├── queries.sql                # 10 documented analytical SQL queries
├── requirements.txt           # Flask, mysql-connector-python, python-dotenv
├── .env.example               # Database & Flask environment configuration template
├── templates/                 # Jinja2 + Bootstrap 5 HTML templates
│   ├── base.html
│   ├── login.html
│   ├── student_dashboard.html
│   ├── student_applications.html
│   ├── student_offers.html
│   ├── admin_dashboard.html
│   ├── admin_companies.html
│   ├── admin_jobs.html
│   ├── admin_students.html
│   ├── admin_applications.html
│   ├── analytics.html
│   └── sql_console.html
└── static/
    ├── css/style.css
    └── js/
        ├── main.js
        └── charts.js
```

---

## Database Architecture & DBMS Concepts Demonstrated

- **3NF Relational Schema (`schema.sql`)**:
  - **14 Tables**: `Branch`, `Student`, `StudentPhone`, `Skill`, `StudentSkill`, `Company`, `CompanyLocation`, `Coordinator`, `JobPosting`, `JobEligibility`, `Application`, `Round`, `RoundResult`, `Offer`.
  - **Multivalued Attributes (1NF Decomposition)**: `StudentPhone(usn, phone)` and `CompanyLocation(company_id, location)`.
  - **Many-to-Many (M:N) Junctions**: `StudentSkill(usn, skill_id, proficiency)` and `JobEligibility(job_id, branch_id)`.
  - **Weak Entity**: `Round(job_id, round_no, round_type)` with composite primary key `(job_id, round_no)` cascading from `JobPosting`.
  - **Constraints**: `CHECK (cgpa BETWEEN 0 AND 10)`, `UNIQUE (usn, job_id)` preventing duplicate applications, `UNIQUE (app_id)` on `Offer`, `ENUM` types, and `ON DELETE CASCADE / RESTRICT`.
- **Advanced DBMS Features (`features.sql`)**:
  - **Views**: `placed_students_summary`, `open_jobs_view`, `branch_placement_stats`.
  - **Trigger 1 (`trg_validate_application`)**: `BEFORE INSERT ON Application` blocks ineligible applications (CGPA below `min_cgpa`, expired deadline / closed status, or branch not in `JobEligibility`) using `SIGNAL SQLSTATE '45000'`.
  - **Trigger 2 (`trg_after_offer_accepted`)**: `AFTER UPDATE ON Offer` automatically sets `Student.placed_status = 'Placed'` when `Offer.accepted` transitions to `TRUE`.
  - **Stored Procedure (`accept_offer`)**: Uses `START TRANSACTION ... FOR UPDATE ... COMMIT` with an `EXIT HANDLER FOR SQLEXCEPTION` rollback to atomically accept one offer and reject all other pending offers for the same student.
  - **Stored Function (`get_placement_percentage`)**: Computes placed percentage for any `branch_id`.
  - **Indexes**: `idx_application_job_id` on `Application(job_id)` and `idx_student_branch_id` on `Student(branch_id)`.

---

## Prerequisites

- **MySQL Server 8.0+** (with `mysql` CLI or MySQL Workbench)
- **Python 3.10+** and `pip`

---

## Step 1: Set Up MySQL 8 Database (Run SQL Files in Order)

Open a terminal and execute the SQL files in the exact order below:

```bash
# 1. Create database and all 14 normalized tables
mysql -u root -p < schema.sql

# 2. Create stored function, views, triggers, stored procedure, and indexes
mysql -u root -p < features.sql

# 3. Populate realistic campus placement seed data
mysql -u root -p < seed.sql
```

*(Optional)* Verify the 10 analysis queries directly in MySQL CLI:

```bash
mysql -u root -p < queries.sql
```

---

## Step 2: Configure Environment & Install Python Dependencies

1. Create a virtual environment and install dependencies:

```bash
python3 -m venv venv
source venv/bin/activate        # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

2. Create a `.env` file in the project root (copied from `.env.example`):

```bash
cp .env.example .env
```

Edit `.env` with your MySQL credentials:

```ini
DB_HOST="127.0.0.1"
DB_PORT="3306"
DB_USER="root"
DB_PASSWORD="your_mysql_password"
DB_NAME="campus_placement_db"
FLASK_SECRET_KEY="any_random_secret_string"
```

---

## Step 3: Start the Flask Application

```bash
python app.py
```

Open your browser and visit: **http://127.0.0.1:5000**

---

## Deploying to Railway (Public Link for Anyone to Test)

Railway lets you host **Python Flask** and **MySQL 8** together and gives you a public HTTPS URL.

1. **Push this project to GitHub** (already pre-configured with `Procfile`, `nixpacks.toml`, `railway.json`, `gunicorn`, and `init_db.py`).
2. **Create a Railway Project**:
   - Go to [railway.com](https://railway.com) -> **New Project** -> **Deploy from GitHub repo** and select your repository.
   - Click **+ New** -> **Database** -> **Add MySQL** inside the same Railway project.
3. **Configure Environment Variables** on your Flask web service (**Variables** tab):
   - `FLASK_SECRET_KEY` = any random hex string
   - `DB_NAME` = `campus_placement_db`
   - Reference the MySQL service variables (or set `MYSQL_URL` = `${{MySQL.MYSQL_URL}}` — `db.py` reads `MYSQL_URL` and `MYSQL*` automatically!).
4. **Initialize the Railway MySQL Database** (one-time step):
   - Copy the **Public Networking** `MYSQL_PUBLIC_URL` from your Railway MySQL service's **Variables** / **Connect** tab.
   - Run locally once:
     ```bash
     MYSQL_URL="mysql://root:PASSWORD@HOST:PORT/railway" python init_db.py
     ```
     *(Or use the `mysql` CLI with `schema.sql`, `features.sql`, and `seed.sql`.)*
5. **Generate Public Domain**:
   - In your Flask service's **Settings** -> **Networking** -> click **Generate Domain** to get your shareable `https://...up.railway.app` link.

---

## Viva Demonstration Tips

1. **Trigger Demo (`trg_validate_application`)**: Sign in as a Student (e.g., `1RV23ME015`), uncheck **Eligible Only** on the Open Drives page, and click **Test Trigger Apply** on a CSE-only or high-CGPA job (or click **Test Deadline Trigger** on a closed job) to show the MySQL `SIGNAL SQLSTATE '45000'` error surfaced in the UI.
2. **Atomic Transaction Demo (`accept_offer` + `trg_after_offer_accepted`)**: Sign in as `1RV23CS001` or `1RV23IS001` (both seeded with **2 pending offers**), go to **My Offers**, and click **Accept Offer**. Observe that the chosen offer becomes `Accepted`, the other offer becomes `Declined` atomically, and the student's badge updates to `Placed`.
3. **SQL Console (`/sql-console`) & Analytics (`/analytics`)**: Show the 10 queries (correlated subqueries, `GROUP BY + HAVING`, `LEFT JOIN` anti-join, weak-entity round elimination) alongside live Chart.js visualizations.
