export type BranchName = 'CSE' | 'ISE' | 'ECE' | 'EEE' | 'ME';

export interface Branch {
  branch_id: number;
  branch_name: BranchName;
  hod_name: string;
}

export interface Student {
  usn: string;
  first_name: string;
  last_name: string;
  branch_id: number;
  cgpa: number;
  email: string;
  grad_year: number;
  placed_status: 'Placed' | 'Unplaced';
  skills: string[];
  phones: string[];
}

export interface Company {
  company_id: number;
  name: string;
  industry: string;
  website: string;
  locations: string[];
}

export interface JobPosting {
  job_id: number;
  company_id: number;
  coord_id: number;
  role: string;
  job_type: 'Placement' | 'Internship';
  ctc_or_stipend: number;
  min_cgpa: number;
  deadline: string;
  status: 'Open' | 'Closed';
  eligible_branches: number[];
}

export interface RoundResult {
  app_id: number;
  job_id: number;
  round_no: 1 | 2 | 3;
  round_type: 'Aptitude' | 'Technical' | 'HR';
  result: 'Pass' | 'Fail';
  score: number;
}

export interface Application {
  app_id: number;
  usn: string;
  job_id: number;
  applied_date: string;
  status: 'Applied' | 'Shortlisted' | 'Rejected' | 'Selected';
}

export interface Offer {
  offer_id: number;
  app_id: number;
  package: number;
  joining_date: string;
  accepted: boolean | null;
}

export const BRANCHES: Branch[] = [
  { branch_id: 1, branch_name: 'CSE', hod_name: 'Dr. Ramesh Babu' },
  { branch_id: 2, branch_name: 'ISE', hod_name: 'Dr. Kavitha Rao' },
  { branch_id: 3, branch_name: 'ECE', hod_name: 'Dr. Suresh Kumar' },
  { branch_id: 4, branch_name: 'EEE', hod_name: 'Dr. Meenakshi Iyer' },
  { branch_id: 5, branch_name: 'ME', hod_name: 'Dr. Venkatesh Murthy' },
];

export const INITIAL_COMPANIES: Company[] = [
  { company_id: 1, name: 'Google India', industry: 'Product - Cloud & Search', website: 'https://careers.google.com', locations: ['Bengaluru', 'Hyderabad'] },
  { company_id: 2, name: 'Microsoft India', industry: 'Product - Enterprise Software', website: 'https://careers.microsoft.com', locations: ['Bengaluru', 'Hyderabad', 'Noida'] },
  { company_id: 3, name: 'Amazon Development Centre', industry: 'Product - E-Commerce & AWS', website: 'https://www.amazon.jobs', locations: ['Bengaluru', 'Chennai', 'Hyderabad'] },
  { company_id: 4, name: 'Atlassian', industry: 'Product - Collaboration SaaS', website: 'https://www.atlassian.com/company/careers', locations: ['Bengaluru'] },
  { company_id: 5, name: 'Goldman Sachs', industry: 'FinTech & Investment Banking', website: 'https://www.goldmansachs.com/careers', locations: ['Bengaluru', 'Hyderabad'] },
  { company_id: 6, name: 'Qualcomm India', industry: 'Semiconductor & Wireless', website: 'https://www.qualcomm.com/company/careers', locations: ['Bengaluru', 'Hyderabad'] },
  { company_id: 9, name: 'Tata Consultancy Services', industry: 'IT Services & Consulting', website: 'https://www.tcs.com/careers', locations: ['Bengaluru', 'Mumbai', 'Pune'] },
  { company_id: 10, name: 'Infosys', industry: 'IT Services & Digital', website: 'https://www.infosys.com/careers', locations: ['Bengaluru', 'Mysuru', 'Pune'] },
  { company_id: 11, name: 'Accenture India', industry: 'IT Consulting & Cloud', website: 'https://www.accenture.com/in-en/careers', locations: ['Bengaluru', 'Hyderabad', 'Gurugram'] },
  { company_id: 12, name: 'Wipro Technologies', industry: 'IT Services & Engineering', website: 'https://careers.wipro.com', locations: ['Bengaluru', 'Pune', 'Chennai'] },
  { company_id: 13, name: 'Razorpay', industry: 'Startup - FinTech Payments', website: 'https://razorpay.com/jobs', locations: ['Bengaluru'] },
  { company_id: 14, name: 'Swiggy', industry: 'Startup - Consumer Tech', website: 'https://careers.swiggy.com', locations: ['Bengaluru'] },
  { company_id: 16, name: 'Ather Energy', industry: 'Startup - EV & Core Mobility', website: 'https://www.atherenergy.com/careers', locations: ['Bengaluru', 'Hosur'] },
  { company_id: 17, name: 'Schneider Electric', industry: 'Core Electrical & Automation', website: 'https://www.se.com', locations: ['Bengaluru', 'Vadodara'] },
  { company_id: 18, name: 'Larsen & Toubro', industry: 'Core Mechanical & Infra', website: 'https://www.larsentoubro.com', locations: ['Mumbai', 'Chennai'] },
];

export const INITIAL_STUDENTS: Student[] = [
  { usn: '1RV23CS001', first_name: 'Aarav', last_name: 'Sharma', branch_id: 1, cgpa: 9.48, email: 'aarav.sharma@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['Python', 'SQL', 'Data Structures', 'React', 'AWS'], phones: ['9845011223'] },
  { usn: '1RV23CS002', first_name: 'Diya', last_name: 'Nair', branch_id: 1, cgpa: 9.21, email: 'diya.nair@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['Java', 'SQL', 'Algorithms', 'Spring Boot', 'Docker'], phones: ['9845022334'] },
  { usn: '1RV23CS003', first_name: 'Rohan', last_name: 'Kulkarni', branch_id: 1, cgpa: 8.85, email: 'rohan.k@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['Python', 'Machine Learning', 'SQL', 'Flask'], phones: ['9900112233'] },
  { usn: '1RV23CS004', first_name: 'Ananya', last_name: 'Iyer', branch_id: 1, cgpa: 8.64, email: 'ananya.iyer@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['C++', 'Data Structures', 'SQL', 'React'], phones: ['9741001122'] },
  { usn: '1RV23IS001', first_name: 'Karthik', last_name: 'Gowda', branch_id: 2, cgpa: 9.15, email: 'karthik.g@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['Python', 'SQL', 'React', 'Node.js', 'Git'], phones: ['9880123456'] },
  { usn: '1RV23IS002', first_name: 'Sneha', last_name: 'Deshmukh', branch_id: 2, cgpa: 8.72, email: 'sneha.d@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['Java', 'SQL', 'Data Structures', 'AWS'], phones: ['9980112244'] },
  { usn: '1RV23IS003', first_name: 'Vikram', last_name: 'Verma', branch_id: 2, cgpa: 7.92, email: 'vikram.v@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['Python', 'Django', 'MySQL'], phones: ['9845678901'] },
  { usn: '1RV23EC001', first_name: 'Meera', last_name: 'Menon', branch_id: 3, cgpa: 9.05, email: 'meera.m@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['C++', 'Embedded C', 'VLSI', 'SQL', 'Python'], phones: ['9739011223'] },
  { usn: '1RV23EC002', first_name: 'Aditya', last_name: 'Reddy', branch_id: 3, cgpa: 8.40, email: 'aditya.r@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['Embedded C', 'IoT', 'Python', 'MATLAB'], phones: ['9900223344'] },
  { usn: '1RV23EC003', first_name: 'Pooja', last_name: 'Patel', branch_id: 3, cgpa: 7.65, email: 'pooja.p@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['VLSI', 'Embedded C', 'SQL'], phones: ['9845112299'] },
  { usn: '1RV23EE001', first_name: 'Siddharth', last_name: 'Joshi', branch_id: 4, cgpa: 8.55, email: 'siddharth.j@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['Power Systems', 'MATLAB', 'Python', 'SQL'], phones: ['9740112233'] },
  { usn: '1RV23EE002', first_name: 'Neha', last_name: 'Rao', branch_id: 4, cgpa: 7.45, email: 'neha.rao@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['Power Systems', 'IoT', 'C++'], phones: ['9886011223'] },
  { usn: '1RV23ME001', first_name: 'Pranav', last_name: 'Gupta', branch_id: 5, cgpa: 8.32, email: 'pranav.g@campus.edu.in', grad_year: 2026, placed_status: 'Placed', skills: ['AutoCAD', 'MATLAB', 'Python', 'SQL'], phones: ['9945011223'] },
  { usn: '1RV23ME015', first_name: 'Rahul', last_name: 'Bhat', branch_id: 5, cgpa: 6.45, email: 'rahul.bhat@campus.edu.in', grad_year: 2026, placed_status: 'Unplaced', skills: ['AutoCAD', 'Communication'], phones: ['9844011223'] },
];

const addDays = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export const INITIAL_JOBS: JobPosting[] = [
  { job_id: 1, company_id: 1, coord_id: 1, role: 'Software Engineer - L3', job_type: 'Placement', ctc_or_stipend: 32.0, min_cgpa: 8.5, deadline: addDays(35), status: 'Open', eligible_branches: [1, 2] },
  { job_id: 2, company_id: 2, coord_id: 1, role: 'Software Development Engineer', job_type: 'Placement', ctc_or_stipend: 28.5, min_cgpa: 8.2, deadline: addDays(40), status: 'Open', eligible_branches: [1, 2, 3] },
  { job_id: 3, company_id: 3, coord_id: 2, role: 'SDE-1 (AWS Cloud)', job_type: 'Placement', ctc_or_stipend: 26.0, min_cgpa: 7.8, deadline: addDays(30), status: 'Open', eligible_branches: [1, 2, 3] },
  { job_id: 4, company_id: 4, coord_id: 1, role: 'Associate Software Engineer', job_type: 'Placement', ctc_or_stipend: 34.0, min_cgpa: 8.5, deadline: addDays(45), status: 'Open', eligible_branches: [1, 2] },
  { job_id: 6, company_id: 6, coord_id: 3, role: 'Associate Modem Engineer', job_type: 'Placement', ctc_or_stipend: 18.5, min_cgpa: 7.5, deadline: addDays(32), status: 'Open', eligible_branches: [1, 3, 4] },
  { job_id: 9, company_id: 9, coord_id: 4, role: 'TCS Digital - Systems Engineer', job_type: 'Placement', ctc_or_stipend: 7.5, min_cgpa: 6.5, deadline: addDays(50), status: 'Open', eligible_branches: [1, 2, 3, 4, 5] },
  { job_id: 11, company_id: 13, coord_id: 2, role: 'Backend Software Engineer', job_type: 'Placement', ctc_or_stipend: 20.0, min_cgpa: 7.5, deadline: addDays(27), status: 'Open', eligible_branches: [1, 2] },
  { job_id: 12, company_id: 16, coord_id: 5, role: 'EV Powertrain Engineer', job_type: 'Placement', ctc_or_stipend: 11.0, min_cgpa: 7.0, deadline: addDays(33), status: 'Open', eligible_branches: [3, 4, 5] },
  { job_id: 15, company_id: 1, coord_id: 1, role: 'SWE Summer Intern', job_type: 'Internship', ctc_or_stipend: 90000, min_cgpa: 8.5, deadline: addDays(29), status: 'Open', eligible_branches: [1, 2] },
  { job_id: 17, company_id: 13, coord_id: 2, role: 'FinTech Product Engineering Intern', job_type: 'Internship', ctc_or_stipend: 50000, min_cgpa: 7.2, deadline: addDays(22), status: 'Open', eligible_branches: [1, 2] },
  { job_id: 21, company_id: 9, coord_id: 4, role: 'TCS Ninja - Assistant Systems Eng', job_type: 'Placement', ctc_or_stipend: 4.5, min_cgpa: 6.0, deadline: addDays(-20), status: 'Closed', eligible_branches: [1, 2, 3, 4, 5] },
  { job_id: 22, company_id: 10, coord_id: 4, role: 'Systems Engineer (Infosys)', job_type: 'Placement', ctc_or_stipend: 5.2, min_cgpa: 6.0, deadline: addDays(-18), status: 'Closed', eligible_branches: [1, 2, 3, 4, 5] },
  { job_id: 25, company_id: 3, coord_id: 1, role: 'SDE Intern -> PPO Track', job_type: 'Placement', ctc_or_stipend: 24.0, min_cgpa: 8.0, deadline: addDays(-25), status: 'Closed', eligible_branches: [1, 2] },
  { job_id: 26, company_id: 5, coord_id: 2, role: 'Summer Analyst -> FTE', job_type: 'Placement', ctc_or_stipend: 22.0, min_cgpa: 8.2, deadline: addDays(-22), status: 'Closed', eligible_branches: [1, 2, 3] },
  { job_id: 30, company_id: 18, coord_id: 5, role: 'Design & Manufacturing Engineer', job_type: 'Placement', ctc_or_stipend: 7.0, min_cgpa: 6.5, deadline: addDays(-14), status: 'Closed', eligible_branches: [5] },
  { job_id: 31, company_id: 14, coord_id: 1, role: 'Site Reliability Engineer', job_type: 'Placement', ctc_or_stipend: 21.0, min_cgpa: 8.8, deadline: addDays(48), status: 'Open', eligible_branches: [1, 2] },
  { job_id: 34, company_id: 17, coord_id: 5, role: 'Industrial Automation (Expired)', job_type: 'Placement', ctc_or_stipend: 8.2, min_cgpa: 7.0, deadline: addDays(-5), status: 'Closed', eligible_branches: [3, 4, 5] },
];

export const INITIAL_APPLICATIONS: Application[] = [
  { app_id: 1, usn: '1RV23CS001', job_id: 25, applied_date: addDays(-65), status: 'Selected' },
  { app_id: 2, usn: '1RV23CS001', job_id: 21, applied_date: addDays(-52), status: 'Selected' },
  { app_id: 3, usn: '1RV23CS001', job_id: 1, applied_date: addDays(-8), status: 'Shortlisted' },
  { app_id: 4, usn: '1RV23CS002', job_id: 25, applied_date: addDays(-64), status: 'Selected' },
  { app_id: 5, usn: '1RV23CS002', job_id: 22, applied_date: addDays(-44), status: 'Selected' },
  { app_id: 6, usn: '1RV23CS003', job_id: 26, applied_date: addDays(-50), status: 'Selected' },
  { app_id: 7, usn: '1RV23CS004', job_id: 25, applied_date: addDays(-63), status: 'Rejected' },
  { app_id: 8, usn: '1RV23IS001', job_id: 26, applied_date: addDays(-48), status: 'Selected' },
  { app_id: 9, usn: '1RV23IS001', job_id: 22, applied_date: addDays(-39), status: 'Selected' },
  { app_id: 10, usn: '1RV23IS002', job_id: 22, applied_date: addDays(-38), status: 'Selected' },
  { app_id: 11, usn: '1RV23EC001', job_id: 26, applied_date: addDays(-47), status: 'Selected' },
  { app_id: 12, usn: '1RV23EC002', job_id: 26, applied_date: addDays(-46), status: 'Rejected' },
  { app_id: 13, usn: '1RV23EC003', job_id: 21, applied_date: addDays(-34), status: 'Selected' },
  { app_id: 14, usn: '1RV23EE001', job_id: 21, applied_date: addDays(-32), status: 'Selected' },
  { app_id: 15, usn: '1RV23EE002', job_id: 21, applied_date: addDays(-30), status: 'Rejected' },
  { app_id: 16, usn: '1RV23ME001', job_id: 30, applied_date: addDays(-25), status: 'Selected' },
  { app_id: 17, usn: '1RV23ME015', job_id: 21, applied_date: addDays(-20), status: 'Rejected' },
  { app_id: 18, usn: '1RV23IS003', job_id: 9, applied_date: addDays(-5), status: 'Applied' },
];

export const INITIAL_ROUND_RESULTS: RoundResult[] = [
  { app_id: 1, job_id: 25, round_no: 1, round_type: 'Aptitude', result: 'Pass', score: 92 },
  { app_id: 1, job_id: 25, round_no: 2, round_type: 'Technical', result: 'Pass', score: 89 },
  { app_id: 1, job_id: 25, round_no: 3, round_type: 'HR', result: 'Pass', score: 94 },
  { app_id: 2, job_id: 21, round_no: 1, round_type: 'Aptitude', result: 'Pass', score: 88 },
  { app_id: 2, job_id: 21, round_no: 2, round_type: 'Technical', result: 'Pass', score: 84 },
  { app_id: 2, job_id: 21, round_no: 3, round_type: 'HR', result: 'Pass', score: 90 },
  { app_id: 3, job_id: 1, round_no: 1, round_type: 'Aptitude', result: 'Pass', score: 91 },
  { app_id: 4, job_id: 25, round_no: 1, round_type: 'Aptitude', result: 'Pass', score: 90 },
  { app_id: 4, job_id: 25, round_no: 2, round_type: 'Technical', result: 'Pass', score: 88 },
  { app_id: 4, job_id: 25, round_no: 3, round_type: 'HR', result: 'Pass', score: 91 },
  { app_id: 7, job_id: 25, round_no: 1, round_type: 'Aptitude', result: 'Pass', score: 74 },
  { app_id: 7, job_id: 25, round_no: 2, round_type: 'Technical', result: 'Fail', score: 48 },
  { app_id: 8, job_id: 26, round_no: 1, round_type: 'Aptitude', result: 'Pass', score: 87 },
  { app_id: 8, job_id: 26, round_no: 2, round_type: 'Technical', result: 'Pass', score: 85 },
  { app_id: 8, job_id: 26, round_no: 3, round_type: 'HR', result: 'Pass', score: 89 },
  { app_id: 12, job_id: 26, round_no: 1, round_type: 'Aptitude', result: 'Fail', score: 45 },
  { app_id: 15, job_id: 21, round_no: 1, round_type: 'Aptitude', result: 'Fail', score: 42 },
  { app_id: 17, job_id: 21, round_no: 1, round_type: 'Aptitude', result: 'Fail', score: 38 },
];

export const INITIAL_OFFERS: Offer[] = [
  { offer_id: 1, app_id: 1, package: 24.5, joining_date: addDays(90), accepted: null },
  { offer_id: 2, app_id: 2, package: 7.5, joining_date: addDays(75), accepted: null },
  { offer_id: 3, app_id: 4, package: 25.0, joining_date: addDays(95), accepted: true },
  { offer_id: 4, app_id: 5, package: 5.5, joining_date: addDays(80), accepted: false },
  { offer_id: 5, app_id: 6, package: 22.8, joining_date: addDays(85), accepted: true },
  { offer_id: 6, app_id: 8, package: 22.0, joining_date: addDays(90), accepted: null },
  { offer_id: 7, app_id: 9, package: 5.4, joining_date: addDays(70), accepted: null },
  { offer_id: 8, app_id: 10, package: 5.6, joining_date: addDays(75), accepted: true },
  { offer_id: 9, app_id: 11, package: 22.5, joining_date: addDays(92), accepted: true },
  { offer_id: 10, app_id: 13, package: 4.8, joining_date: addDays(65), accepted: true },
  { offer_id: 11, app_id: 14, package: 4.9, joining_date: addDays(68), accepted: true },
  { offer_id: 12, app_id: 16, package: 7.2, joining_date: addDays(88), accepted: true },
];

export const SQL_QUERY_DEFINITIONS = [
  {
    id: 1,
    title: 'Placement Percentage per Branch',
    question: 'What is the placement percentage per academic branch?',
    concepts: ['LEFT JOIN', 'GROUP BY', 'CASE WHEN'],
    sql: `SELECT b.branch_name, COUNT(s.usn) AS total_students,
       SUM(CASE WHEN s.placed_status = 'Placed' THEN 1 ELSE 0 END) AS placed_students,
       ROUND((SUM(CASE WHEN s.placed_status = 'Placed' THEN 1 ELSE 0 END) * 100.0) / NULLIF(COUNT(s.usn), 0), 2) AS placement_percentage
FROM Branch b
LEFT JOIN Student s ON b.branch_id = s.branch_id
GROUP BY b.branch_id, b.branch_name
ORDER BY placement_percentage DESC;`,
  },
  {
    id: 2,
    title: 'Package Statistics per Company',
    question: 'What are the average, maximum, and minimum packages offered per company?',
    concepts: ['Multi-table JOIN', 'AVG / MAX / MIN', 'GROUP BY'],
    sql: `SELECT c.name AS company_name, c.industry, COUNT(o.offer_id) AS total_offers,
       ROUND(AVG(o.package), 2) AS avg_package_lpa, MAX(o.package) AS max_package_lpa, MIN(o.package) AS min_package_lpa
FROM Company c
JOIN JobPosting jp ON c.company_id = jp.company_id
JOIN Application a ON jp.job_id = a.job_id
JOIN Offer o ON a.app_id = o.app_id
GROUP BY c.company_id, c.name, c.industry
ORDER BY avg_package_lpa DESC;`,
  },
  {
    id: 3,
    title: 'Above-Average CGPA Students Without Offers',
    question: 'Which students have a CGPA above the overall college average but currently hold no offer?',
    concepts: ['Scalar Subquery', 'NOT EXISTS'],
    sql: `SELECT s.usn, CONCAT(s.first_name, ' ', s.last_name) AS student_name, b.branch_name, s.cgpa
FROM Student s
JOIN Branch b ON s.branch_id = b.branch_id
WHERE s.cgpa > (SELECT AVG(cgpa) FROM Student)
  AND NOT EXISTS (
      SELECT 1 FROM Application a JOIN Offer o ON a.app_id = o.app_id WHERE a.usn = s.usn
  )
ORDER BY s.cgpa DESC;`,
  },
  {
    id: 4,
    title: 'Mass Recruiters (> 5 Offers in Full Seed)',
    question: 'Which companies have made more than 5 job offers?',
    concepts: ['GROUP BY', 'HAVING COUNT > 5'],
    sql: `SELECT c.name AS company_name, c.industry, COUNT(o.offer_id) AS offer_count, ROUND(AVG(o.package), 2) AS avg_package_lpa
FROM Company c
JOIN JobPosting jp ON c.company_id = jp.company_id
JOIN Application a ON jp.job_id = a.job_id
JOIN Offer o ON a.app_id = o.app_id
GROUP BY c.company_id, c.name, c.industry
HAVING COUNT(o.offer_id) > 5
ORDER BY offer_count DESC;`,
  },
  {
    id: 5,
    title: 'Round Elimination Funnel',
    question: 'Which recruitment round type eliminates the most candidates?',
    concepts: ['Composite FK JOIN', 'GROUP BY', 'Aggregates'],
    sql: `SELECT r.round_type, COUNT(*) AS total_evaluated,
       SUM(CASE WHEN rr.result = 'Fail' THEN 1 ELSE 0 END) AS eliminated_count,
       ROUND((SUM(CASE WHEN rr.result = 'Fail' THEN 1 ELSE 0 END) * 100.0) / NULLIF(COUNT(*), 0), 2) AS elimination_rate_pct
FROM RoundResult rr
JOIN Round r ON rr.job_id = r.job_id AND rr.round_no = r.round_no
GROUP BY r.round_type
ORDER BY eliminated_count DESC;`,
  },
  {
    id: 6,
    title: 'Top 10 Skills Among Placed Students',
    question: 'What are the top 10 most common skills among placed students?',
    concepts: ['M:N JOIN', 'GROUP BY', 'LIMIT 10'],
    sql: `SELECT sk.skill_name, COUNT(DISTINCT ss.usn) AS placed_student_count
FROM Skill sk
JOIN StudentSkill ss ON sk.skill_id = ss.skill_id
JOIN Student s ON ss.usn = s.usn
WHERE s.placed_status = 'Placed'
GROUP BY sk.skill_id, sk.skill_name
ORDER BY placed_student_count DESC, sk.skill_name ASC
LIMIT 10;`,
  },
  {
    id: 7,
    title: 'Students Holding Multiple Offers',
    question: 'Which students are holding multiple job offers?',
    concepts: ['HAVING COUNT > 1', 'GROUP_CONCAT'],
    sql: `SELECT s.usn, CONCAT(s.first_name, ' ', s.last_name) AS student_name, b.branch_name, s.cgpa,
       COUNT(o.offer_id) AS offer_count,
       GROUP_CONCAT(CONCAT(c.name, ' (', o.package, ' LPA)') ORDER BY o.package DESC SEPARATOR ', ') AS offers_received
FROM Student s
JOIN Branch b ON s.branch_id = b.branch_id
JOIN Application a ON s.usn = a.usn
JOIN Offer o ON a.app_id = o.app_id
JOIN JobPosting jp ON a.job_id = jp.job_id
JOIN Company c ON jp.company_id = c.company_id
GROUP BY s.usn, s.first_name, s.last_name, b.branch_name, s.cgpa
HAVING COUNT(o.offer_id) > 1;`,
  },
  {
    id: 8,
    title: 'Highest-Paying Company per Branch',
    question: 'Which company offered the highest package in each branch?',
    concepts: ['Correlated Subquery', 'MAX()'],
    sql: `SELECT b.branch_name, c.name AS company_name, jp.role, o.package AS highest_package_lpa
FROM Branch b
JOIN Student s ON b.branch_id = s.branch_id
JOIN Application a ON s.usn = a.usn
JOIN Offer o ON a.app_id = o.app_id
JOIN JobPosting jp ON a.job_id = jp.job_id
JOIN Company c ON jp.company_id = c.company_id
WHERE o.package = (
    SELECT MAX(o2.package) FROM Student s2 JOIN Application a2 ON s2.usn = a2.usn JOIN Offer o2 ON a2.app_id = o2.app_id WHERE s2.branch_id = b.branch_id
)
ORDER BY highest_package_lpa DESC;`,
  },
  {
    id: 9,
    title: 'Month-wise Application Volume',
    question: 'What is the month-wise distribution of job applications?',
    concepts: ['DATE_FORMAT', 'Chronological GROUP BY'],
    sql: `SELECT DATE_FORMAT(applied_date, '%Y-%m') AS application_month,
       DATE_FORMAT(applied_date, '%b %Y') AS month_label,
       COUNT(*) AS total_applications,
       SUM(CASE WHEN status = 'Selected' THEN 1 ELSE 0 END) AS selected_count
FROM Application
GROUP BY DATE_FORMAT(applied_date, '%Y-%m'), DATE_FORMAT(applied_date, '%b %Y')
ORDER BY application_month ASC;`,
  },
  {
    id: 10,
    title: 'Jobs with Zero Applications',
    question: 'Which job postings currently have zero applications?',
    concepts: ['LEFT JOIN', 'IS NULL Anti-Join'],
    sql: `SELECT jp.job_id, c.name AS company_name, jp.role, jp.job_type, jp.ctc_or_stipend, jp.min_cgpa, jp.deadline, jp.status
FROM JobPosting jp
JOIN Company c ON jp.company_id = c.company_id
LEFT JOIN Application a ON jp.job_id = a.job_id
WHERE a.app_id IS NULL
ORDER BY jp.job_id ASC;`,
  },
];
