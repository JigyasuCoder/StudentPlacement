import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Database,
  FileCode2,
  GraduationCap,
  Layers,
  ShieldCheck,
  Terminal,
  Users,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import {
  Application,
  BRANCHES,
  Company,
  INITIAL_APPLICATIONS,
  INITIAL_COMPANIES,
  INITIAL_JOBS,
  INITIAL_OFFERS,
  INITIAL_ROUND_RESULTS,
  INITIAL_STUDENTS,
  JobPosting,
  Offer,
  RoundResult,
  SQL_QUERY_DEFINITIONS,
  Student,
} from './data/placementData';

type Role = 'student' | 'admin';
type TabKey =
  | 'drives'
  | 'applications'
  | 'offers'
  | 'admin_overview'
  | 'admin_companies'
  | 'admin_jobs'
  | 'admin_students'
  | 'analytics'
  | 'sql_console'
  | 'setup';

interface FlashMsg {
  type: 'success' | 'danger' | 'warning' | 'info';
  text: string;
}

export default function App() {
  const [role, setRole] = useState<Role>('student');
  const [activeUsn, setActiveUsn] = useState<string>('1RV23CS001');
  const [tab, setTab] = useState<TabKey>('drives');
  const [flash, setFlash] = useState<FlashMsg | null>(null);

  // Stateful simulated MySQL tables
  const [students, setStudents] = useState<Student[]>(INITIAL_STUDENTS);
  const [companies, setCompanies] = useState<Company[]>(INITIAL_COMPANIES);
  const [jobs, setJobs] = useState<JobPosting[]>(INITIAL_JOBS);
  const [applications, setApplications] = useState<Application[]>(INITIAL_APPLICATIONS);
  const [roundResults] = useState<RoundResult[]>(INITIAL_ROUND_RESULTS);
  const [offers, setOffers] = useState<Offer[]>(INITIAL_OFFERS);

  // Student Filters
  const [jobTypeFilter, setJobTypeFilter] = useState<'All' | 'Placement' | 'Internship'>('All');
  const [minPkgFilter, setMinPkgFilter] = useState<string>('');
  const [eligibleOnly, setEligibleOnly] = useState<boolean>(false);
  const [searchQ, setSearchQ] = useState<string>('');

  // Admin quick add forms
  const [newCompName, setNewCompName] = useState('');
  const [newCompIndustry, setNewCompIndustry] = useState('');
  const [newCompLoc, setNewCompLoc] = useState('Bengaluru');

  const [newJobCompanyId, setNewJobCompanyId] = useState<number>(1);
  const [newJobRole, setNewJobRole] = useState('');
  const [newJobType, setNewJobType] = useState<'Placement' | 'Internship'>('Placement');
  const [newJobCtc, setNewJobCtc] = useState('14.0');
  const [newJobCgpa, setNewJobCgpa] = useState('7.5');

  const activeStudent = useMemo(
    () => students.find((s) => s.usn === activeUsn) || students[0],
    [students, activeUsn]
  );

  const branchMap = useMemo(
    () => Object.fromEntries(BRANCHES.map((b) => [b.branch_id, b])),
    []
  );
  const companyMap = useMemo(
    () => Object.fromEntries(companies.map((c) => [c.company_id, c])),
    [companies]
  );

  const switchRole = (nextRole: Role) => {
    setRole(nextRole);
    setFlash(null);
    setTab(nextRole === 'student' ? 'drives' : 'admin_overview');
  };

  // Simulated MySQL Trigger: trg_validate_application (BEFORE INSERT ON Application)
  const handleApplyJob = (job: JobPosting) => {
    const today = new Date().toISOString().slice(0, 10);
    if (applications.some((a) => a.usn === activeStudent.usn && a.job_id === job.job_id)) {
      setFlash({
        type: 'warning',
        text: 'Duplicate Entry (UNIQUE uq_application_usn_job): You have already applied to this job posting.',
      });
      return;
    }
    if (activeStudent.cgpa < job.min_cgpa) {
      setFlash({
        type: 'danger',
        text: `MySQL Trigger [SIGNAL SQLSTATE '45000']: Application blocked — Your CGPA (${activeStudent.cgpa.toFixed(2)}) is below minimum required CGPA (${job.min_cgpa.toFixed(2)}).`,
      });
      return;
    }
    if (job.deadline < today || job.status !== 'Open') {
      setFlash({
        type: 'danger',
        text: `MySQL Trigger [SIGNAL SQLSTATE '45000']: Application blocked — The application deadline (${job.deadline}) has passed or the drive is closed.`,
      });
      return;
    }
    if (!job.eligible_branches.includes(activeStudent.branch_id)) {
      setFlash({
        type: 'danger',
        text: `MySQL Trigger [SIGNAL SQLSTATE '45000']: Application blocked — Branch ${branchMap[activeStudent.branch_id]?.branch_name} is not in JobEligibility for this drive.`,
      });
      return;
    }

    const nextId = Math.max(0, ...applications.map((a) => a.app_id)) + 1;
    setApplications((prev) => [
      { app_id: nextId, usn: activeStudent.usn, job_id: job.job_id, applied_date: today, status: 'Applied' },
      ...prev,
    ]);
    setFlash({
      type: 'success',
      text: `Application #${nextId} submitted to ${companyMap[job.company_id]?.name} (${job.role})!`,
    });
  };

  // Simulated Stored Procedure: accept_offer(offer_id) + Trigger: trg_after_offer_accepted
  const handleAcceptOffer = (offerId: number) => {
    const target = offers.find((o) => o.offer_id === offerId);
    if (!target) return;
    const targetApp = applications.find((a) => a.app_id === target.app_id);
    if (!targetApp) return;

    const alreadyAccepted = offers.some((o) => {
      const a = applications.find((ap) => ap.app_id === o.app_id);
      return a?.usn === targetApp.usn && o.accepted === true && o.offer_id !== offerId;
    });
    if (alreadyAccepted) {
      setFlash({
        type: 'danger',
        text: "Stored Procedure [SIGNAL SQLSTATE '45000']: You have already accepted another placement offer.",
      });
      return;
    }

    setOffers((prev) =>
      prev.map((o) => {
        const app = applications.find((a) => a.app_id === o.app_id);
        if (o.offer_id === offerId) return { ...o, accepted: true };
        if (app?.usn === targetApp.usn && o.accepted === null) return { ...o, accepted: false };
        return o;
      })
    );
    setStudents((prev) =>
      prev.map((s) => (s.usn === targetApp.usn ? { ...s, placed_status: 'Placed' } : s))
    );
    setFlash({
      type: 'success',
      text: `Transaction Committed (accept_offer(${offerId})): Offer accepted, other pending offers declined atomically, and trg_after_offer_accepted set placed_status = 'Placed'.`,
    });
  };

  const handleAddCompany = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompName.trim() || !newCompIndustry.trim()) return;
    const nextId = Math.max(0, ...companies.map((c) => c.company_id)) + 1;
    setCompanies((prev) => [
      {
        company_id: nextId,
        name: newCompName.trim(),
        industry: newCompIndustry.trim(),
        website: `https://careers.${newCompName.toLowerCase().replace(/\s+/g, '')}.com`,
        locations: newCompLoc.split(',').map((s) => s.trim()).filter(Boolean),
      },
      ...prev,
    ]);
    setNewCompName('');
    setNewCompIndustry('');
    setFlash({ type: 'success', text: `Inserted company into Company & CompanyLocation.` });
  };

  const handleAddJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJobRole.trim()) return;
    const nextId = Math.max(0, ...jobs.map((j) => j.job_id)) + 1;
    const dl = new Date();
    dl.setDate(dl.getDate() + 30);
    setJobs((prev) => [
      {
        job_id: nextId,
        company_id: newJobCompanyId,
        coord_id: 1,
        role: newJobRole.trim(),
        job_type: newJobType,
        ctc_or_stipend: Number(newJobCtc) || 10,
        min_cgpa: Number(newJobCgpa) || 7.0,
        deadline: dl.toISOString().slice(0, 10),
        status: 'Open',
        eligible_branches: [1, 2, 3],
      },
      ...prev,
    ]);
    setNewJobRole('');
    setFlash({ type: 'success', text: `Published JobPosting #${nextId} with JobEligibility & 3 weak-entity Rounds.` });
  };

  // Filtered open jobs for Student view
  const todayStr = new Date().toISOString().slice(0, 10);
  const openJobs = useMemo(() => {
    return jobs
      .filter((j) => j.status === 'Open' && j.deadline >= todayStr)
      .filter((j) => (jobTypeFilter === 'All' ? true : j.job_type === jobTypeFilter))
      .filter((j) => {
        if (!minPkgFilter) return true;
        const minP = Number(minPkgFilter);
        const annualized = j.job_type === 'Placement' ? j.ctc_or_stipend : (j.ctc_or_stipend * 12) / 100000;
        return annualized >= minP;
      })
      .filter((j) => {
        if (!eligibleOnly) return true;
        return activeStudent.cgpa >= j.min_cgpa && j.eligible_branches.includes(activeStudent.branch_id);
      })
      .filter((j) => {
        if (!searchQ.trim()) return true;
        const comp = companyMap[j.company_id]?.name.toLowerCase() || '';
        return comp.includes(searchQ.toLowerCase()) || j.role.toLowerCase().includes(searchQ.toLowerCase());
      });
  }, [jobs, todayStr, jobTypeFilter, minPkgFilter, eligibleOnly, searchQ, activeStudent, companyMap]);

  const closedJobs = useMemo(
    () => jobs.filter((j) => j.status === 'Closed' || j.deadline < todayStr),
    [jobs, todayStr]
  );

  const studentApps = useMemo(
    () => applications.filter((a) => a.usn === activeStudent.usn),
    [applications, activeStudent.usn]
  );

  const studentOffers = useMemo(
    () =>
      offers.filter((o) => {
        const a = applications.find((ap) => ap.app_id === o.app_id);
        return a?.usn === activeStudent.usn;
      }),
    [offers, applications, activeStudent.usn]
  );

  // Compute live results for all 10 SQL Queries from in-memory state
  const computedQueries = useMemo(() => {
    // Q1: Branch placement %
    const q1 = BRANCHES.map((b) => {
      const bStu = students.filter((s) => s.branch_id === b.branch_id);
      const placed = bStu.filter((s) => s.placed_status === 'Placed').length;
      return {
        branch_name: b.branch_name,
        total_students: bStu.length,
        placed_students: placed,
        placement_percentage: bStu.length ? Number(((placed * 100) / bStu.length).toFixed(2)) : 0,
      };
    }).sort((a, b) => b.placement_percentage - a.placement_percentage);

    // Q2: Package per company
    const compStatsMap = new Map<number, number[]>();
    offers.forEach((o) => {
      const app = applications.find((a) => a.app_id === o.app_id);
      const job = app ? jobs.find((j) => j.job_id === app.job_id) : undefined;
      if (job) {
        const arr = compStatsMap.get(job.company_id) || [];
        arr.push(o.package);
        compStatsMap.set(job.company_id, arr);
      }
    });
    const q2 = Array.from(compStatsMap.entries())
      .map(([cid, pkgs]) => ({
        company_name: companyMap[cid]?.name || 'Company',
        industry: companyMap[cid]?.industry || '',
        total_offers: pkgs.length,
        avg_package_lpa: Number((pkgs.reduce((s, v) => s + v, 0) / pkgs.length).toFixed(2)),
        max_package_lpa: Math.max(...pkgs),
        min_package_lpa: Math.min(...pkgs),
      }))
      .sort((a, b) => b.avg_package_lpa - a.avg_package_lpa);

    // Q3: Above average CGPA with no offer
    const avgCgpa = students.reduce((s, st) => s + st.cgpa, 0) / students.length;
    const stuWithOffer = new Set(
      offers
        .map((o) => applications.find((a) => a.app_id === o.app_id)?.usn)
        .filter((u): u is string => Boolean(u))
    );
    const q3 = students
      .filter((s) => s.cgpa > avgCgpa && !stuWithOffer.has(s.usn))
      .map((s) => ({
        usn: s.usn,
        student_name: `${s.first_name} ${s.last_name}`,
        branch_name: branchMap[s.branch_id]?.branch_name,
        cgpa: s.cgpa,
      }))
      .sort((a, b) => b.cgpa - a.cgpa);

    // Q4: Companies > 5 offers (in full seed.sql TCS=8, Infosys=7, Accenture=6, Wipro=6; in compact preview show >=2 or full note)
    const q4 = q2
      .filter((c) => c.total_offers > 1)
      .map((c) => ({
        company_name: c.company_name,
        industry: c.industry,
        offer_count: c.total_offers,
        avg_package_lpa: c.avg_package_lpa,
      }));

    // Q5: Round elimination
    const q5 = (['Aptitude', 'Technical', 'HR'] as const)
      .map((rt) => {
        const rows = roundResults.filter((r) => r.round_type === rt);
        const fail = rows.filter((r) => r.result === 'Fail').length;
        return {
          round_type: rt,
          total_evaluated: rows.length,
          eliminated_count: fail,
          elimination_rate_pct: rows.length ? Number(((fail * 100) / rows.length).toFixed(2)) : 0,
        };
      })
      .sort((a, b) => b.eliminated_count - a.eliminated_count);

    // Q6: Top skills among placed students
    const skillCount = new Map<string, number>();
    students
      .filter((s) => s.placed_status === 'Placed')
      .forEach((s) => {
        s.skills.forEach((sk) => skillCount.set(sk, (skillCount.get(sk) || 0) + 1));
      });
    const q6 = Array.from(skillCount.entries())
      .map(([skill_name, placed_student_count]) => ({ skill_name, placed_student_count }))
      .sort((a, b) => b.placed_student_count - a.placed_student_count)
      .slice(0, 10);

    // Q7: Multiple offers
    const stuOfferMap = new Map<string, string[]>();
    offers.forEach((o) => {
      const app = applications.find((a) => a.app_id === o.app_id);
      const job = app ? jobs.find((j) => j.job_id === app.job_id) : undefined;
      if (app && job) {
        const arr = stuOfferMap.get(app.usn) || [];
        arr.push(`${companyMap[job.company_id]?.name} (${o.package} LPA)`);
        stuOfferMap.set(app.usn, arr);
      }
    });
    const q7 = Array.from(stuOfferMap.entries())
      .filter(([, arr]) => arr.length > 1)
      .map(([usn, arr]) => {
        const st = students.find((s) => s.usn === usn)!;
        return {
          usn,
          student_name: `${st.first_name} ${st.last_name}`,
          branch_name: branchMap[st.branch_id]?.branch_name,
          offer_count: arr.length,
          offers_received: arr.join(', '),
        };
      });

    // Q8: Highest-paying company per branch
    const q8 = BRANCHES.map((b) => {
      let bestCompany = '';
      let bestRole = '';
      let bestPkg = -1;
      offers.forEach((o) => {
        const app = applications.find((a) => a.app_id === o.app_id);
        const st = app ? students.find((s) => s.usn === app.usn) : undefined;
        const job = app ? jobs.find((j) => j.job_id === app.job_id) : undefined;
        if (st && job && st.branch_id === b.branch_id && o.package > bestPkg) {
          bestPkg = o.package;
          bestCompany = companyMap[job.company_id]?.name || '';
          bestRole = job.role;
        }
      });
      return bestPkg >= 0
        ? { branch_name: b.branch_name, company_name: bestCompany, role: bestRole, highest_package_lpa: bestPkg }
        : null;
    }).filter((x): x is { branch_name: 'CSE' | 'ISE' | 'ECE' | 'EEE' | 'ME'; company_name: string; role: string; highest_package_lpa: number } => Boolean(x));

    // Q9: Month-wise applications
    const monthMap = new Map<string, { total: number; selected: number }>();
    applications.forEach((a) => {
      const m = a.applied_date.slice(0, 7);
      const cur = monthMap.get(m) || { total: 0, selected: 0 };
      cur.total += 1;
      if (a.status === 'Selected') cur.selected += 1;
      monthMap.set(m, cur);
    });
    const q9 = Array.from(monthMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([application_month, v]) => ({
        application_month,
        total_applications: v.total,
        selected_count: v.selected,
      }));

    // Q10: Jobs with zero applications
    const appliedJobIds = new Set(applications.map((a) => a.job_id));
    const q10 = jobs
      .filter((j) => !appliedJobIds.has(j.job_id))
      .map((j) => ({
        job_id: j.job_id,
        company_name: companyMap[j.company_id]?.name,
        role: j.role,
        job_type: j.job_type,
        min_cgpa: j.min_cgpa,
        status: j.status,
      }));

    return [q1, q2, q3, q4, q5, q6, q7, q8, q9, q10] as Record<string, unknown>[][];
  }, [students, companies, jobs, applications, roundResults, offers, branchMap, companyMap]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center font-bold text-sm">
              CP
            </div>
            <div>
              <div className="font-semibold leading-tight">Campus Placement &amp; Internship Cell</div>
              <div className="text-xs text-slate-400">MySQL 8 + Python Flask DBMS Micro Project Preview</div>
            </div>
          </div>

          {/* Role Switcher */}
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-slate-800 p-1 text-xs font-medium">
              <button
                onClick={() => switchRole('student')}
                className={`px-3 py-1.5 rounded-md transition ${
                  role === 'student' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 inline mr-1" />
                Student Portal
              </button>
              <button
                onClick={() => switchRole('admin')}
                className={`px-3 py-1.5 rounded-md transition ${
                  role === 'admin' ? 'bg-blue-600 text-white' : 'text-slate-300 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 inline mr-1" />
                Admin / Coordinator
              </button>
            </div>

            {role === 'student' && (
              <select
                value={activeUsn}
                onChange={(e) => {
                  setActiveUsn(e.target.value);
                  setFlash(null);
                }}
                className="bg-slate-800 border border-slate-700 text-xs rounded-lg px-2.5 py-1.5 text-white"
              >
                {students.map((s) => (
                  <option key={s.usn} value={s.usn}>
                    {s.usn} — {s.first_name} ({branchMap[s.branch_id]?.branch_name}, {s.cgpa})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Sub-nav */}
        <div className="bg-slate-800/80 border-t border-slate-700">
          <div className="max-w-7xl mx-auto px-4 flex flex-wrap gap-1 py-1.5 text-xs font-medium">
            {role === 'student' ? (
              <>
                <NavBtn active={tab === 'drives'} onClick={() => setTab('drives')} icon={<Briefcase className="w-3.5 h-3.5" />} label="Open Drives" />
                <NavBtn active={tab === 'applications'} onClick={() => setTab('applications')} icon={<FileCode2 className="w-3.5 h-3.5" />} label={`My Applications (${studentApps.length})`} />
                <NavBtn active={tab === 'offers'} onClick={() => setTab('offers')} icon={<Award className="w-3.5 h-3.5" />} label={`My Offers (${studentOffers.length})`} />
              </>
            ) : (
              <>
                <NavBtn active={tab === 'admin_overview'} onClick={() => setTab('admin_overview')} icon={<Layers className="w-3.5 h-3.5" />} label="Overview" />
                <NavBtn active={tab === 'admin_companies'} onClick={() => setTab('admin_companies')} icon={<Building2 className="w-3.5 h-3.5" />} label="Companies" />
                <NavBtn active={tab === 'admin_jobs'} onClick={() => setTab('admin_jobs')} icon={<Briefcase className="w-3.5 h-3.5" />} label="Job Postings" />
                <NavBtn active={tab === 'admin_students'} onClick={() => setTab('admin_students')} icon={<Users className="w-3.5 h-3.5" />} label="Students" />
              </>
            )}
            <NavBtn active={tab === 'analytics'} onClick={() => setTab('analytics')} icon={<BarChart3 className="w-3.5 h-3.5" />} label="Analytics (10 Queries)" />
            <NavBtn active={tab === 'sql_console'} onClick={() => setTab('sql_console')} icon={<Terminal className="w-3.5 h-3.5" />} label="SQL Console" />
            <NavBtn active={tab === 'setup'} onClick={() => setTab('setup')} icon={<Database className="w-3.5 h-3.5" />} label="Flask & MySQL Files" />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        {flash && (
          <div
            className={`p-4 rounded-xl border flex items-start justify-between gap-3 text-sm ${
              flash.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : flash.type === 'danger'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex items-center gap-2.5 font-medium">
              {flash.type === 'success' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-red-600 shrink-0" />
              )}
              <span>{flash.text}</span>
            </div>
            <button onClick={() => setFlash(null)} className="text-xs opacity-60 hover:opacity-100">
              Dismiss
            </button>
          </div>
        )}

        {/* STUDENT: OPEN DRIVES */}
        {tab === 'drives' && (
          <div className="space-y-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">
                  {activeStudent.first_name} {activeStudent.last_name}{' '}
                  <span className="text-sm font-normal text-slate-500">({activeStudent.usn})</span>
                </h2>
                <p className="text-sm text-slate-600 mt-0.5">
                  Branch: <strong>{branchMap[activeStudent.branch_id]?.branch_name}</strong> &bull; CGPA:{' '}
                  <strong>{activeStudent.cgpa.toFixed(2)}</strong> &bull; Skills: {activeStudent.skills.join(', ')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span
                  className={`px-3 py-1 rounded-md text-xs font-semibold ${
                    activeStudent.placed_status === 'Placed'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {activeStudent.placed_status}
                </span>
              </div>
            </div>

            {/* Filters */}
            <div className="bg-white rounded-xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Search Company / Role</label>
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="e.g. Google, SDE"
                  className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Job Type</label>
                <select
                  value={jobTypeFilter}
                  onChange={(e) => setJobTypeFilter(e.target.value as 'All' | 'Placement' | 'Internship')}
                  className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
                >
                  <option value="All">All Types</option>
                  <option value="Placement">Placement</option>
                  <option value="Internship">Internship</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Min Package (LPA)</label>
                <input
                  type="number"
                  value={minPkgFilter}
                  onChange={(e) => setMinPkgFilter(e.target.value)}
                  placeholder="e.g. 10"
                  className="w-full border border-slate-300 rounded-lg px-3 py-1.5 text-sm"
                />
              </div>
              <label className="flex items-center gap-2 text-sm font-medium text-slate-700 pb-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={eligibleOnly}
                  onChange={(e) => setEligibleOnly(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Eligible Only (CGPA + Branch)
              </label>
            </div>

            {/* Open Jobs Table */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex justify-between items-center">
                <h3 className="font-bold text-slate-800">Open Drives (open_jobs_view)</h3>
                <span className="text-xs text-slate-500">Click &ldquo;Test Trigger&rdquo; on ineligible jobs to see MySQL SIGNAL SQLSTATE</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3">Company &amp; Role</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">CTC / Stipend</th>
                      <th className="px-4 py-3">Min CGPA</th>
                      <th className="px-4 py-3">Eligible Branches</th>
                      <th className="px-4 py-3">Deadline</th>
                      <th className="px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {openJobs.map((j) => {
                      const comp = companyMap[j.company_id];
                      const existing = studentApps.find((a) => a.job_id === j.job_id);
                      const isEligible =
                        activeStudent.cgpa >= j.min_cgpa &&
                        j.eligible_branches.includes(activeStudent.branch_id);
                      return (
                        <tr key={j.job_id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900">{comp?.name}</div>
                            <div className="text-xs text-blue-600">{j.role}</div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-700">
                              {j.job_type}
                            </span>
                          </td>
                          <td className="px-4 py-3 font-semibold">
                            {j.job_type === 'Internship'
                              ? `₹${j.ctc_or_stipend.toLocaleString()} / mo`
                              : `₹${j.ctc_or_stipend.toFixed(2)} LPA`}
                          </td>
                          <td className={`px-4 py-3 font-medium ${activeStudent.cgpa >= j.min_cgpa ? 'text-emerald-600' : 'text-red-600'}`}>
                            {j.min_cgpa.toFixed(2)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">
                            {j.eligible_branches.map((b) => branchMap[b]?.branch_name).join(', ')}
                          </td>
                          <td className="px-4 py-3 text-xs text-slate-600">{j.deadline}</td>
                          <td className="px-4 py-3">
                            {existing ? (
                              <span className="px-2.5 py-1 rounded text-xs font-semibold bg-slate-100 text-slate-700">
                                {existing.status}
                              </span>
                            ) : (
                              <button
                                onClick={() => handleApplyJob(j)}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                                  isEligible
                                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                    : 'border border-red-300 text-red-700 hover:bg-red-50'
                                }`}
                              >
                                {isEligible ? 'Apply Now' : 'Test Trigger Apply'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Closed Drives Trigger Test */}
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                Closed / Expired Drives (Test Deadline Trigger)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <tbody className="divide-y divide-slate-100">
                    {closedJobs.slice(0, 3).map((cj) => (
                      <tr key={cj.job_id}>
                        <td className="px-4 py-2.5 font-semibold">{companyMap[cj.company_id]?.name}</td>
                        <td className="px-4 py-2.5">{cj.role}</td>
                        <td className="px-4 py-2.5 text-red-600">Deadline: {cj.deadline}</td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            onClick={() => handleApplyJob(cj)}
                            className="px-2.5 py-1 rounded border border-red-300 text-red-700 hover:bg-red-50 font-medium"
                          >
                            Test Deadline Trigger
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* STUDENT: MY APPLICATIONS */}
        {tab === 'applications' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-bold text-slate-800">My Applications &amp; Round Results ({activeStudent.usn})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="px-4 py-3">Company &amp; Role</th>
                    <th className="px-4 py-3">Applied</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Round Results (Weak Entity)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentApps.map((a) => {
                    const job = jobs.find((j) => j.job_id === a.job_id)!;
                    const rrs = roundResults.filter((r) => r.app_id === a.app_id);
                    return (
                      <tr key={a.app_id}>
                        <td className="px-4 py-3">
                          <div className="font-semibold">{companyMap[job.company_id]?.name}</div>
                          <div className="text-xs text-blue-600">{job.role}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{a.applied_date}</td>
                        <td className="px-4 py-3">
                          <span className="px-2.5 py-0.5 rounded text-xs font-semibold bg-slate-100 text-slate-800">
                            {a.status}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            {rrs.length === 0 ? (
                              <span className="text-xs text-slate-400">Awaiting Round 1</span>
                            ) : (
                              rrs.map((r) => (
                                <span
                                  key={r.round_no}
                                  className={`px-2 py-0.5 rounded text-xs border ${
                                    r.result === 'Pass'
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                      : 'bg-red-50 border-red-200 text-red-700'
                                  }`}
                                >
                                  R{r.round_no} {r.round_type}: {r.result} ({r.score})
                                </span>
                              ))
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* STUDENT: MY OFFERS */}
        {tab === 'offers' && (
          <div className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 text-sm text-blue-900">
              <strong>Atomic Transaction Demo:</strong> Select student <code>1RV23CS001</code> (Aarav) or{' '}
              <code>1RV23IS001</code> (Karthik) above — both have <strong>2 pending offers</strong>. Clicking{' '}
              <strong>Accept Offer</strong> executes <code>CALL accept_offer(offer_id)</code> inside a transaction,
              accepting one offer, declining the other automatically, and firing <code>trg_after_offer_accepted</code>.
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {studentOffers.map((o) => {
                const app = applications.find((a) => a.app_id === o.app_id)!;
                const job = jobs.find((j) => j.job_id === app.job_id)!;
                const comp = companyMap[job.company_id];
                return (
                  <div
                    key={o.offer_id}
                    className={`bg-white rounded-xl border p-5 space-y-3 ${
                      o.accepted === true
                        ? 'border-emerald-400'
                        : o.accepted === null
                        ? 'border-amber-300'
                        : 'border-slate-200 opacity-75'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-slate-900">{comp?.name}</h4>
                        <p className="text-xs text-slate-500">{job.role}</p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          o.accepted === true
                            ? 'bg-emerald-100 text-emerald-800'
                            : o.accepted === false
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {o.accepted === true ? 'Accepted' : o.accepted === false ? 'Declined' : 'Pending'}
                      </span>
                    </div>
                    <div className="text-2xl font-bold text-blue-700">₹{o.package.toFixed(2)} LPA</div>
                    <div className="text-xs text-slate-500">Joining Date: {o.joining_date}</div>
                    {o.accepted === null && (
                      <button
                        onClick={() => handleAcceptOffer(o.offer_id)}
                        className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
                      >
                        Accept Offer (Atomic Transaction)
                      </button>
                    )}
                  </div>
                );
              })}
              {studentOffers.length === 0 && (
                <div className="col-span-full bg-white rounded-xl border p-8 text-center text-slate-500 text-sm">
                  No offers found for {activeStudent.usn}. Switch to 1RV23CS001 or 1RV23IS001 to test multi-offer acceptance.
                </div>
              )}
            </div>
          </div>
        )}

        {/* ADMIN: OVERVIEW */}
        {tab === 'admin_overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <KpiCard label="Students (Sample)" value={students.length} />
              <KpiCard label="Placed Students" value={students.filter((s) => s.placed_status === 'Placed').length} accent="text-emerald-600" />
              <KpiCard label="Companies" value={companies.length} accent="text-blue-600" />
              <KpiCard label="Open Drives" value={openJobs.length} accent="text-indigo-600" />
            </div>
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex justify-between">
                <h3 className="font-bold">Branch Placement Stats (View: branch_placement_stats)</h3>
                <code className="text-xs text-slate-500">get_placement_percentage(branch_id)</code>
              </div>
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Placed / Total</th>
                    <th className="px-4 py-3">Placement %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {computedQueries[0].map((r: Record<string, unknown>) => (
                    <tr key={String(r.branch_name)}>
                      <td className="px-4 py-3 font-semibold">{String(r.branch_name)}</td>
                      <td className="px-4 py-3">{String(r.placed_students)} / {String(r.total_students)}</td>
                      <td className="px-4 py-3 w-64">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-slate-100 h-2.5 rounded-full overflow-hidden">
                            <div
                              className="bg-emerald-500 h-full"
                              style={{ width: `${Number(r.placement_percentage)}%` }}
                            />
                          </div>
                          <span className="text-xs font-semibold w-12 text-right">{String(r.placement_percentage)}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ADMIN: COMPANIES */}
        {tab === 'admin_companies' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleAddCompany} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Plus className="w-4 h-4" /> Add Company
              </h3>
              <input
                value={newCompName}
                onChange={(e) => setNewCompName(e.target.value)}
                placeholder="Company Name (e.g. Flipkart)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
              <input
                value={newCompIndustry}
                onChange={(e) => setNewCompIndustry(e.target.value)}
                placeholder="Industry (e.g. Product - E-Commerce)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
              <input
                value={newCompLoc}
                onChange={(e) => setNewCompLoc(e.target.value)}
                placeholder="Locations (comma separated)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
              <button type="submit" className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold">
                Save Company
              </button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Industry</th>
                    <th className="px-4 py-3">Locations (CompanyLocation)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {companies.map((c) => (
                    <tr key={c.company_id}>
                      <td className="px-4 py-3 font-semibold">{c.name}</td>
                      <td className="px-4 py-3 text-slate-600">{c.industry}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{c.locations.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ADMIN: JOBS */}
        {tab === 'admin_jobs' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form onSubmit={handleAddJob} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 h-fit">
              <h3 className="font-bold text-slate-800 flex items-center gap-2">
                <Plus className="w-4 h-4" /> Publish Job Posting
              </h3>
              <select
                value={newJobCompanyId}
                onChange={(e) => setNewJobCompanyId(Number(e.target.value))}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                {companies.map((c) => (
                  <option key={c.company_id} value={c.company_id}>{c.name}</option>
                ))}
              </select>
              <input
                value={newJobRole}
                onChange={(e) => setNewJobRole(e.target.value)}
                placeholder="Role (e.g. Data Engineer)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                required
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newJobType}
                  onChange={(e) => setNewJobType(e.target.value as 'Placement' | 'Internship')}
                  className="border border-slate-300 rounded-lg px-2 py-2 text-xs"
                >
                  <option value="Placement">Placement</option>
                  <option value="Internship">Internship</option>
                </select>
                <input
                  value={newJobCtc}
                  onChange={(e) => setNewJobCtc(e.target.value)}
                  placeholder="CTC/Stipend"
                  className="border border-slate-300 rounded-lg px-2 py-2 text-xs"
                />
                <input
                  value={newJobCgpa}
                  onChange={(e) => setNewJobCgpa(e.target.value)}
                  placeholder="Min CGPA"
                  className="border border-slate-300 rounded-lg px-2 py-2 text-xs"
                />
              </div>
              <button type="submit" className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-semibold">
                Publish Drive
              </button>
            </form>
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="px-4 py-3">Company &amp; Role</th>
                    <th className="px-4 py-3">Package</th>
                    <th className="px-4 py-3">Min CGPA</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {jobs.map((j) => (
                    <tr key={j.job_id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{companyMap[j.company_id]?.name}</div>
                        <div className="text-xs text-blue-600">{j.role} ({j.job_type})</div>
                      </td>
                      <td className="px-4 py-3 font-medium">
                        {j.job_type === 'Internship' ? `₹${j.ctc_or_stipend.toLocaleString()}/mo` : `₹${j.ctc_or_stipend} LPA`}
                      </td>
                      <td className="px-4 py-3">{j.min_cgpa.toFixed(2)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${j.status === 'Open' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'}`}>
                          {j.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ADMIN: STUDENTS */}
        {tab === 'admin_students' && (
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 font-bold">Students Directory</div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-500 border-b">
                  <tr>
                    <th className="px-4 py-3">USN</th>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">CGPA</th>
                    <th className="px-4 py-3">Skills</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((s) => (
                    <tr key={s.usn}>
                      <td className="px-4 py-3 font-semibold">{s.usn}</td>
                      <td className="px-4 py-3">{s.first_name} {s.last_name}</td>
                      <td className="px-4 py-3">{branchMap[s.branch_id]?.branch_name}</td>
                      <td className="px-4 py-3 font-medium">{s.cgpa.toFixed(2)}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{s.skills.join(', ')}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${s.placed_status === 'Placed' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                          {s.placed_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ANALYTICS DASHBOARD */}
        {tab === 'analytics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Bar visual: Branch Placement % */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h4 className="font-bold text-slate-800 mb-4">Branch-wise Placement % (Query 1)</h4>
                <div className="space-y-3">
                  {computedQueries[0].map((r: Record<string, unknown>) => (
                    <div key={String(r.branch_name)} className="space-y-1">
                      <div className="flex justify-between text-xs font-medium">
                        <span>{String(r.branch_name)}</span>
                        <span>{String(r.placement_percentage)}% ({String(r.placed_students)}/{String(r.total_students)})</span>
                      </div>
                      <div className="w-full bg-slate-100 h-3 rounded-full overflow-hidden">
                        <div className="bg-blue-600 h-full rounded-full" style={{ width: `${Number(r.placement_percentage)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bar visual: Top Skills */}
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h4 className="font-bold text-slate-800 mb-4">Top Skills Among Placed Students (Query 6)</h4>
                <div className="space-y-2.5">
                  {computedQueries[5].slice(0, 6).map((r: Record<string, unknown>) => {
                    const maxVal = Number(computedQueries[5][0]?.placed_student_count || 1);
                    const pct = Math.round((Number(r.placed_student_count) / maxVal) * 100);
                    return (
                      <div key={String(r.skill_name)} className="space-y-1">
                        <div className="flex justify-between text-xs font-medium">
                          <span>{String(r.skill_name)}</span>
                          <span>{String(r.placed_student_count)} placed students</span>
                        </div>
                        <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden">
                          <div className="bg-violet-600 h-full rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* All 10 Query Tables */}
            {SQL_QUERY_DEFINITIONS.map((qDef, idx) => (
              <QueryResultCard key={qDef.id} qDef={qDef} rows={computedQueries[idx]} showSql={false} />
            ))}
          </div>
        )}

        {/* SQL CONSOLE */}
        {tab === 'sql_console' && (
          <div className="space-y-6">
            <div className="bg-slate-900 text-slate-100 rounded-xl p-5">
              <h3 className="font-bold text-lg">SQL Console — queries.sql</h3>
              <p className="text-xs text-slate-400 mt-1">
                Every analytical query below is executed via parameterized raw SQL in Flask (<code>app.py</code>) against MySQL 8.
              </p>
            </div>
            {SQL_QUERY_DEFINITIONS.map((qDef, idx) => (
              <QueryResultCard key={qDef.id} qDef={qDef} rows={computedQueries[idx]} showSql={true} />
            ))}
          </div>
        )}

        {/* PROJECT FILES & SETUP */}
        {tab === 'setup' && (
          <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Generated Full-Stack Python Flask + MySQL 8 Files</h3>
              <p className="text-sm text-slate-600 mt-1">
                All requested DBMS project files have been generated in the project workspace root. Run them locally with MySQL 8 and Python 3.10+.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div className="font-bold text-slate-800 mb-2">Core Backend &amp; SQL Files</div>
                <ul className="space-y-1 text-xs font-mono text-slate-700">
                  <li>schema.sql (14 tables in 3NF + Weak Entity)</li>
                  <li>features.sql (3 Views, 2 Triggers, accept_offer(), get_placement_percentage(), 2 Indexes)</li>
                  <li>seed.sql (100 Students, 18 Companies, 34 Jobs, 401 Apps, 502 RoundResults, 54 Offers)</li>
                  <li>queries.sql (10 Documented Analytical Queries)</li>
                  <li>db.py &amp; app.py (Raw mysql-connector-python, parameterized SQL)</li>
                  <li>requirements.txt &amp; README.md</li>
                </ul>
              </div>
              <div className="bg-slate-900 text-slate-100 rounded-lg p-4 font-mono text-xs space-y-2">
                <div className="text-slate-400"># 1. Load MySQL 8 scripts in order</div>
                <div>mysql -u root -p &lt; schema.sql</div>
                <div>mysql -u root -p &lt; features.sql</div>
                <div>mysql -u root -p &lt; seed.sql</div>
                <div className="text-slate-400 pt-2"># 2. Install deps &amp; start Flask</div>
                <div>pip install -r requirements.txt</div>
                <div>cp .env.example .env</div>
                <div>python app.py</div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function NavBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded-md flex items-center gap-1.5 transition ${
        active ? 'bg-slate-900 text-white' : 'text-slate-300 hover:text-white hover:bg-slate-700/50'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function KpiCard({ label, value, accent = 'text-slate-900' }: { label: string; value: number; accent?: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`text-2xl font-bold mt-1 ${accent}`}>{value}</div>
    </div>
  );
}

function QueryResultCard({
  qDef,
  rows,
  showSql,
}: {
  qDef: (typeof SQL_QUERY_DEFINITIONS)[number];
  rows: Record<string, unknown>[];
  showSql: boolean;
}) {
  const cols = rows.length > 0 ? Object.keys(rows[0]) : [];
  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap justify-between items-center gap-2">
        <div>
          <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-xs font-semibold mr-2">
            Query #{qDef.id}
          </span>
          <span className="font-bold text-slate-900">{qDef.title}</span>
          <div className="text-xs text-slate-500 mt-0.5">{qDef.question}</div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {qDef.concepts.map((c) => (
            <span key={c} className="px-2 py-0.5 rounded border border-slate-200 bg-slate-50 text-xs text-slate-600">
              {c}
            </span>
          ))}
        </div>
      </div>
      <div className={showSql ? 'grid grid-cols-1 lg:grid-cols-12' : ''}>
        {showSql && (
          <div className="lg:col-span-5 bg-slate-50 p-3 border-b lg:border-b-0 lg:border-r border-slate-200">
            <pre className="bg-slate-900 text-slate-100 p-3 rounded-lg text-xs overflow-x-auto leading-relaxed">
              {qDef.sql}
            </pre>
          </div>
        )}
        <div className={showSql ? 'lg:col-span-7 overflow-x-auto' : 'overflow-x-auto'}>
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 uppercase text-slate-500 border-b border-slate-200">
              <tr>
                {cols.map((col) => (
                  <th key={col} className="px-4 py-2.5">{col}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r, i) => (
                <tr key={i} className="hover:bg-slate-50">
                  {cols.map((col) => (
                    <td key={col} className="px-4 py-2.5">{String(r[col] ?? '—')}</td>
                  ))}
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td className="px-4 py-4 text-center text-slate-400">No rows returned.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
