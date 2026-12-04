// Campus Placement & Internship Management System - Chart.js Visualizations

function renderAnalyticsCharts(payload) {
  if (!payload || typeof Chart === "undefined") return;

  Chart.defaults.font.family = "'Inter', system-ui, sans-serif";
  Chart.defaults.color = "#475569";

  // 1. Branch-wise Placement Percentage (Bar Chart)
  const branchCtx = document.getElementById("branchPlacementChart");
  if (branchCtx && payload.branch_placement) {
    new Chart(branchCtx, {
      type: "bar",
      data: {
        labels: payload.branch_placement.map((r) => r.branch_name),
        datasets: [
          {
            label: "Placement %",
            data: payload.branch_placement.map((r) => Number(r.placement_percentage || 0)),
            backgroundColor: ["#2563eb", "#0ea5e9", "#10b981", "#f59e0b", "#6366f1"],
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, max: 100, ticks: { callback: (v) => v + "%" } },
        },
        plugins: { legend: { display: false } },
      },
    });
  }

  // 2. Package Distribution per Company (Avg vs Max LPA)
  const pkgCtx = document.getElementById("packageDistChart");
  if (pkgCtx && payload.company_packages) {
    new Chart(pkgCtx, {
      type: "bar",
      data: {
        labels: payload.company_packages.map((r) => r.company_name),
        datasets: [
          {
            label: "Avg Package (LPA)",
            data: payload.company_packages.map((r) => Number(r.avg_package_lpa || 0)),
            backgroundColor: "#3b82f6",
            borderRadius: 4,
          },
          {
            label: "Max Package (LPA)",
            data: payload.company_packages.map((r) => Number(r.max_package_lpa || 0)),
            backgroundColor: "#10b981",
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: { beginAtZero: true, title: { display: true, text: "Package (LPA)" } },
        },
      },
    });
  }

  // 3. Round Elimination Funnel
  const roundCtx = document.getElementById("roundEliminationChart");
  if (roundCtx && payload.round_elimination) {
    new Chart(roundCtx, {
      type: "bar",
      data: {
        labels: payload.round_elimination.map((r) => r.round_type),
        datasets: [
          {
            label: "Total Evaluated",
            data: payload.round_elimination.map((r) => Number(r.total_evaluated || 0)),
            backgroundColor: "#cbd5e1",
            borderRadius: 4,
          },
          {
            label: "Eliminated (Fail)",
            data: payload.round_elimination.map((r) => Number(r.eliminated_count || 0)),
            backgroundColor: "#ef4444",
            borderRadius: 4,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        scales: { x: { beginAtZero: true } },
      },
    });
  }

  // 4. Top 10 Skills Among Placed Students
  const skillCtx = document.getElementById("topSkillsChart");
  if (skillCtx && payload.top_skills) {
    new Chart(skillCtx, {
      type: "bar",
      data: {
        labels: payload.top_skills.map((r) => r.skill_name),
        datasets: [
          {
            label: "Placed Students",
            data: payload.top_skills.map((r) => Number(r.placed_student_count || 0)),
            backgroundColor: "#8b5cf6",
            borderRadius: 5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
        plugins: { legend: { display: false } },
      },
    });
  }

  // 5. Month-wise Applications Trend
  const monthCtx = document.getElementById("monthlyAppsChart");
  if (monthCtx && payload.monthly_apps) {
    new Chart(monthCtx, {
      type: "line",
      data: {
        labels: payload.monthly_apps.map((r) => r.month_label),
        datasets: [
          {
            label: "Total Applications",
            data: payload.monthly_apps.map((r) => Number(r.total_applications || 0)),
            borderColor: "#2563eb",
            backgroundColor: "rgba(37, 99, 235, 0.12)",
            fill: true,
            tension: 0.3,
          },
          {
            label: "Selected",
            data: payload.monthly_apps.map((r) => Number(r.selected_count || 0)),
            borderColor: "#10b981",
            backgroundColor: "rgba(16, 185, 129, 0.12)",
            fill: true,
            tension: 0.3,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
      },
    });
  }
}
