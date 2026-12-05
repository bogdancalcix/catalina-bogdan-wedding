/* ==========================================================================
   BOGDAN & CĂTĂLINA · 28.05.2027 — Minimal Heirloom RSVP Ledger Controller
   Zero-Supabase · Server-checked password via Google Apps Script Web App
   Interactive KPI filtering · Exact DD.MM.YYYY, HH:MM:SS timestamps · CSV
   ========================================================================== */

(() => {
  "use strict";

  const RSVP_API_URL = "https://gfkpxyxgrfaumyqalgpg.supabase.co/functions/v1/mywedding-api";
  const WEDDING_SLUG = "bogdan-catalina";
  const LOCAL_STORAGE_KEY = "cb_rsvp_replies_v1";
  const PREVIEW_PASSCODE = "28052027"; // Preview mode only (never used when RSVP_API_URL is live)

  const SAMPLE_PREVIEW_REPLIES = [
    {
      id: "sample_1",
      submitted_at: "2026-12-03T23:54:06.000Z",
      full_name: "Alina Bostan",
      attending: true,
      guest_count: 1,
      guest_names: "",
      dietary: "",
      shuttle: true,
      message: "Multă răbdare și un proces cât mai frumos pentru pregătirile de nuntă! Mă bucur mult că voi face parte din povestea acestei zile speciale!",
      lang: "ro"
    },
    {
      id: "sample_2",
      submitted_at: "2026-12-03T21:07:54.000Z",
      full_name: "Birca Corina",
      attending: true,
      guest_count: 2,
      guest_names: "Filimon Dan",
      dietary: "Nu",
      shuttle: false,
      message: "Abia așteptăm ziua voastră!",
      lang: "ro"
    },
    {
      id: "sample_3",
      submitted_at: "2026-12-03T18:09:14.000Z",
      full_name: "Marco Bellini",
      attending: true,
      guest_count: 2,
      guest_names: "Giulia Ferretti",
      dietary: "Fără lactoză",
      shuttle: true,
      message: "Che meraviglia Dal Contadino! Non vediamo l'ora di festeggiare con voi.",
      lang: "it"
    },
    {
      id: "sample_4",
      submitted_at: "2026-12-02T14:20:00.000Z",
      full_name: "Radu Marinescu",
      attending: false,
      guest_count: 0,
      guest_names: "",
      dietary: "",
      shuttle: false,
      message: "Ne pare tare rău că nu putem ajunge, dar vă trimitem toată dragostea noastră!",
      lang: "ro"
    }
  ];

  /* Ornate Double-Border Inverted-Corner Frame + Corner Diamond Pips */
  const framePath = (w, h, inset, r) => {
    const x1 = inset;
    const x2 = w - inset;
    const y1 = inset;
    const y2 = h - inset;
    return `M${x1 + r} ${y1} H${x2 - r} A${r} ${r} 0 0 0 ${x2} ${y1 + r} V${y2 - r} A${r} ${r} 0 0 0 ${x2 - r} ${y2} H${x1 + r} A${r} ${r} 0 0 0 ${x1} ${y2 - r} V${y1 + r} A${r} ${r} 0 0 0 ${x1 + r} ${y1} Z`;
  };

  const cornerPipsSvg = (w, h, inset, r, color) => {
    const d = 2.1;
    const off = inset + r * 0.34;
    const pts = [[off, off], [w - off, off], [w - off, h - off], [off, h - off]];
    return pts
      .map(
        ([cx, cy]) =>
          `<path d="M ${cx.toFixed(1)},${(cy - d).toFixed(1)} L ${(cx + d).toFixed(1)},${cy.toFixed(1)} L ${cx.toFixed(1)},${(cy + d).toFixed(1)} L ${(cx - d).toFixed(1)},${cy.toFixed(1)} Z" fill="${color}" opacity="0.82"></path>`
      )
      .join("");
  };

  const paintOrnateFrame = (svg) => {
    const rect = svg.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    const color = svg.getAttribute("data-ornate-frame") || "var(--gold-deep)";
    svg.innerHTML =
      `<path d="${framePath(rect.width, rect.height, 12, 16)}" fill="none" stroke="${color}" stroke-width="1"></path>` +
      `<path d="${framePath(rect.width, rect.height, 17, 13)}" fill="none" stroke="${color}" stroke-width="0.6" opacity="0.7"></path>` +
      cornerPipsSvg(rect.width, rect.height, 12, 16, color);
  };

  document.querySelectorAll("svg[data-ornate-frame]").forEach((svg) => {
    paintOrnateFrame(svg);
    if ("ResizeObserver" in window) {
      new ResizeObserver(() => paintOrnateFrame(svg)).observe(svg);
    }
  });

  const gateSection = document.getElementById("salon-gate");
  const gateForm = document.getElementById("gate-form");
  const passwordInput = document.getElementById("salon-password");
  const gateError = document.getElementById("gate-error");
  const gateSubmit = document.getElementById("gate-submit");
  const gateHint = document.getElementById("gate-preview-hint");
  const dashboard = document.getElementById("salon-dashboard");
  const demoBanner = document.getElementById("demo-banner");
  const repliesList = document.getElementById("replies-list");
  const searchInput = document.getElementById("salon-search-input");
  const kpiBtns = Array.from(document.querySelectorAll(".kpi-box[data-filter]"));
  const filterStatusSep = document.getElementById("filter-status-sep");
  const clearFilterBtn = document.getElementById("btn-clear-filter");
  const refreshBtn = document.getElementById("btn-refresh");
  const exportBtn = document.getElementById("btn-export");
  const lockBtn = document.getElementById("btn-lock");

  const kpiYes = document.getElementById("kpi-yes");
  const kpiNo = document.getElementById("kpi-no");
  const kpiGuests = document.getElementById("kpi-guests");
  const kpiShuttle = document.getElementById("kpi-shuttle");

  let activePassword = "";
  let allReplies = [];
  let activeFilter = "all";
  let searchQuery = "";

  if (!RSVP_API_URL && gateHint) {
    gateHint.hidden = false;
  }

  const esc = (str) =>
    String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const pad2 = (n) => String(n).padStart(2, "0");

  /* Clean European timestamp: DD.MM.YYYY, HH:MM:SS */
  const formatTimestamp = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}, ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
  };

  const normalizeRow = (r) => ({
    id: r.id || "",
    submitted_at: r.submitted_at || r.timestamp || "",
    full_name: String(r.full_name || "").trim(),
    attending:
      r.attending === true ||
      String(r.attending).toLowerCase() === "true" ||
      String(r.attending).toLowerCase() === "yes",
    guest_count: Number(r.guest_count) || 0,
    guest_names: String(r.guest_names || "").trim(),
    dietary: String(r.dietary || "").trim(),
    shuttle:
      r.shuttle === true ||
      String(r.shuttle).toLowerCase() === "true" ||
      String(r.shuttle).toLowerCase() === "yes",
    message: String(r.message || "").trim(),
    lang: String(r.lang || "ro").toUpperCase()
  });

  const fetchReplies = async (password) => {
    if (RSVP_API_URL) {
      const res = await fetch(RSVP_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ action: "list_rsvps", wedding_slug: WEDDING_SLUG, password })
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401 || (data && data.error === "unauthorized")) {
        throw new Error("unauthorized");
      }
      if (!res.ok || !data || data.ok === false) {
        throw new Error("server");
      }
      return Array.isArray(data.replies) ? data.replies.map(normalizeRow) : [];
    }

    if (password !== PREVIEW_PASSCODE) {
      throw new Error("unauthorized");
    }
    let stored = [];
    try {
      stored = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || "[]");
    } catch {}
    const combined = stored.length > 0 ? stored : SAMPLE_PREVIEW_REPLIES;
    return combined.map(normalizeRow);
  };

  const updateKPIs = (rows) => {
    let attendingParties = 0;
    let decliningParties = 0;
    let totalGuests = 0;
    let shuttleSeats = 0;

    rows.forEach((r) => {
      if (r.attending) {
        attendingParties += 1;
        const count = Math.max(1, r.guest_count);
        totalGuests += count;
        if (r.shuttle) shuttleSeats += count;
      } else {
        decliningParties += 1;
      }
    });

    if (kpiYes) kpiYes.textContent = String(attendingParties);
    if (kpiNo) kpiNo.textContent = String(decliningParties);
    if (kpiGuests) kpiGuests.textContent = String(totalGuests);
    if (kpiShuttle) kpiShuttle.textContent = String(shuttleSeats);
  };

  const syncFilterUI = () => {
    kpiBtns.forEach((btn) => {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-filter") === activeFilter ? "true" : "false");
    });
    const isFiltered = activeFilter !== "all";
    if (filterStatusSep) filterStatusSep.hidden = !isFiltered;
    if (clearFilterBtn) clearFilterBtn.hidden = !isFiltered;
  };

  const getFilteredReplies = () => {
    const q = searchQuery.trim().toLowerCase();
    return allReplies.filter((r) => {
      if (activeFilter === "yes" && !r.attending) return false;
      if (activeFilter === "no" && r.attending) return false;
      if (activeFilter === "shuttle" && !(r.attending && r.shuttle)) return false;
      if (q) {
        const hay = `${r.full_name} ${r.guest_names} ${r.dietary} ${r.message} ${r.lang}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  };

  const renderReplies = () => {
    if (!repliesList) return;
    const rows = getFilteredReplies();

    if (!rows.length) {
      repliesList.innerHTML = `<div class="ledger-empty">Niciun răspuns pentru această selecție.</div>`;
      return;
    }

    repliesList.innerHTML = rows
      .map((r) => {
        const count = Math.max(1, r.guest_count);
        const metaParts = [formatTimestamp(r.submitted_at), r.lang];
        if (r.attending) {
          metaParts.push(r.shuttle ? "autocar" : "fără autocar");
        }

        const badgeHtml = r.attending
          ? `<span class="status-tag status-tag--yes">VINE &middot; ${count}</span>`
          : `<span class="status-tag status-tag--no">NU VINE</span>`;

        const fieldLines = [];
        if (r.attending && r.guest_names) {
          fieldLines.push(`<p><span class="guest-field-label">Însoțitori:</span> ${esc(r.guest_names)}</p>`);
        }
        if (r.attending && r.dietary) {
          fieldLines.push(`<p><span class="guest-field-label">Meniu:</span> ${esc(r.dietary)}</p>`);
        }
        const fieldsHtml = fieldLines.length ? `<div class="guest-fields">${fieldLines.join("")}</div>` : "";

        const quoteHtml = r.message
          ? `<p class="guest-quote">„${esc(r.message)}”</p>`
          : "";

        return `
          <article class="guest-card">
            <div class="guest-card-top">
              <div>
                <h2 class="guest-name">${esc(r.full_name)}</h2>
                <p class="guest-meta">${esc(metaParts.filter(Boolean).join(" · "))}</p>
              </div>
              ${badgeHtml}
            </div>
            ${fieldsHtml}
            ${quoteHtml}
          </article>
        `;
      })
      .join("");
  };

  const loadAndRender = async (password) => {
    const rows = await fetchReplies(password);
    allReplies = rows.sort((a, b) => Date.parse(b.submitted_at || 0) - Date.parse(a.submitted_at || 0));
    updateKPIs(allReplies);
    syncFilterUI();
    renderReplies();
  };

  if (gateForm) {
    gateForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = (passwordInput ? passwordInput.value : "").trim();
      if (!pw) {
        gateError.textContent = "Te rugăm să introduci parola.";
        gateError.hidden = false;
        return;
      }

      gateError.hidden = true;
      gateSubmit.disabled = true;
      gateSubmit.textContent = "Se verifică…";

      try {
        await loadAndRender(pw);
        activePassword = pw;
        gateSection.hidden = true;
        dashboard.hidden = false;
        if (!RSVP_API_URL && demoBanner) demoBanner.hidden = false;
      } catch (err) {
        gateError.textContent =
          err && err.message === "unauthorized"
            ? "Parolă incorectă. Te rugăm să încerci din nou."
            : "Nu am putut încărca răspunsurile. Încearcă din nou.";
        gateError.hidden = false;
      } finally {
        gateSubmit.disabled = false;
        gateSubmit.textContent = "Intră";
      }
    });
  }

  kpiBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-filter") || "all";
      activeFilter = activeFilter === target && target !== "all" ? "all" : target;
      syncFilterUI();
      renderReplies();
    });
  });

  if (clearFilterBtn) {
    clearFilterBtn.addEventListener("click", () => {
      activeFilter = "all";
      syncFilterUI();
      renderReplies();
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", () => {
      searchQuery = searchInput.value;
      renderReplies();
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener("click", async () => {
      if (!activePassword) return;
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Se încarcă…";
      try {
        await loadAndRender(activePassword);
      } finally {
        refreshBtn.disabled = false;
        refreshBtn.textContent = "Reîncarcă";
      }
    });
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const headers = ["Data", "Nume", "Vine", "Persoane", "Însoțitori", "Meniu", "Autocar", "Mesaj", "Limba"];
      const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [
        headers.map(csvEsc).join(","),
        ...allReplies.map((r) =>
          [
            formatTimestamp(r.submitted_at),
            r.full_name,
            r.attending ? "Da" : "Nu",
            r.attending ? Math.max(1, r.guest_count) : 0,
            r.guest_names,
            r.dietary,
            r.attending ? (r.shuttle ? "Da" : "Nu") : "Nu",
            r.message,
            r.lang
          ]
            .map(csvEsc)
            .join(",")
        )
      ];
      const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bogdan-catalina-rsvps-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }

  if (lockBtn) {
    lockBtn.addEventListener("click", () => {
      activePassword = "";
      allReplies = [];
      activeFilter = "all";
      searchQuery = "";
      if (searchInput) searchInput.value = "";
      if (passwordInput) passwordInput.value = "";
      dashboard.hidden = true;
      gateSection.hidden = false;
      if (passwordInput) passwordInput.focus();
    });
  }
})();
