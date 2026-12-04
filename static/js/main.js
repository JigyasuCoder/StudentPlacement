// Campus Placement & Internship Management System - General Client Scripts

document.addEventListener("DOMContentLoaded", () => {
  // Auto-dismiss non-danger flash alerts after 6 seconds
  document.querySelectorAll(".alert.auto-dismiss").forEach((el) => {
    setTimeout(() => {
      const bsAlert = bootstrap.Alert.getOrCreateInstance(el);
      bsAlert.close();
    }, 6000);
  });

  // Copy SQL button handler on SQL Console
  document.querySelectorAll("[data-copy-sql]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const targetId = btn.getAttribute("data-copy-sql");
      const codeEl = document.getElementById(targetId);
      if (!codeEl) return;
      try {
        await navigator.clipboard.writeText(codeEl.textContent.trim());
        const original = btn.innerHTML;
        btn.innerHTML = '<i class="bi bi-check2 me-1"></i>Copied';
        setTimeout(() => {
          btn.innerHTML = original;
        }, 1800);
      } catch (e) {
        console.error("Clipboard copy failed:", e);
      }
    });
  });
});
