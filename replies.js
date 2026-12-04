/* ==========================================================================
   CĂTĂLINA & BOGDAN · Private RSVP Replies Controller (Exact Lovable Aesthetic)
   Zero-Supabase · Server-checked password via Google Apps Script Web App
   Includes local preview store when RSVP_API_URL is unconfigured.
   ========================================================================== */

(() => {
  "use strict";

  const RSVP_API_URL = "";
  const LOCAL_STORAGE_KEY = "cb_rsvp_replies_v1";
  const PREVIEW_PASSCODE = "28052027"; // Preview mode only (never used when RSVP_API_URL is live)

  const SAMPLE_PREVIEW_REPLIES = [
    {
      id: "sample_1",
      submitted_at: "2026-12-03T18:24:00.000Z",
      full_name: "Elena & Andrei Ionescu",
      attending: true,
      guest_count: 2,
      guest_names: "Andrei Ionescu",
      dietary: "Fără lactoză (Elena)",
      shuttle: true,
      message: "Abia așteptăm să dansăm sub cerul liber în Colli Euganei! Vă îmbrățișăm cu mult drag.",
      lang: "ro"
    },
    {
      id: "sample_2",
      submitted_at: "2026-12-03T15:10:00.000Z",
      full_name: "Marco Bellini",
      attending: true,
      guest_count: 2,
      guest_names: "Giulia Ferretti",
      dietary: "",
      shuttle: false,
      message: "Che meraviglia Dal Contadino! Non vediamo l'ora di festeggiare con voi.",
      lang: "it"
    },
    {
      id: "sample_3",
      submitted_at: "2026-12-02T20:45:00.000Z",
      full_name: "Claire & Thomas Laurent",
      attending: true,
      guest_count: 2,
      guest_names: "Thomas Laurent",
      dietary: "Vegetarian (Claire)",
      shuttle: true,
      message: "So honored to be part of your weekend in Padova. Flights to Marco Polo already booked!",
      lang: "en"
    },
    {
      id: "sample_4",
      submitted_at: "2026-12-01T11:12:00.000Z",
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

  /* Exact Lovable Ornate Double-Border Frame (ResizeObserver) */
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
  const filterBtns = Array.from(document.querySelectorAll("[data-filter]"));
  const refreshBtn = document.getElementById("btn-refresh");
  const exportBtn = document.getElementById("btn-export");
  const lockBtn = document.getElementById("btn-lock");

  const kpiGuests = document.getElementById("kpi-guests");
  const kpiYes = document.getElementById("kpi-yes");
  const kpiNo = document.getElementById("kpi-no");
  const kpiShuttle = document.getElementById("kpi-shuttle");
  const kpiDietary = document.getElementById("kpi-dietary");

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

  const formatDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString("ro-RO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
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
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "list", password })
      });
      if (!res.ok) throw new Error("network");
      const data = await res.json();
      if (!data || data.ok === false) {
        throw new Error(data && data.error === "unauthorized" ? "unauthorized" : "server");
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
    let confirmedGuests = 0;
    let attendingCount = 0;
    let decliningCount = 0;
    let shuttleSeats = 0;
    let dietaryCount = 0;

    rows.forEach((r) => {
      if (r.attending) {
        attendingCount += 1;
        const count = Math.max(1, r.guest_count);
        confirmedGuests += count;
        if (r.shuttle) shuttleSeats += count;
        if (r.dietary) dietaryCount += 1;
      } else {
        decliningCount += 1;
      }
    });

    if (kpiGuests) kpiGuests.textContent = String(confirmedGuests);
    if (kpiYes) kpiYes.textContent = String(attendingCount);
    if (kpiNo) kpiNo.textContent = String(decliningCount);
    if (kpiShuttle) kpiShuttle.textContent = String(shuttleSeats);
    if (kpiDietary) kpiDietary.textContent = String(dietaryCount);
  };

  const getFilteredReplies = () => {
    const q = searchQuery.trim().toLowerCase();
    return allReplies.filter((r) => {
      if (activeFilter === "yes" && !r.attending) return false;
      if (activeFilter === "no" && r.attending) return false;
      if (activeFilter === "shuttle" && !(r.attending && r.shuttle)) return false;
      if (activeFilter === "dietary" && !(r.attending && r.dietary)) return false;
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
      repliesList.innerHTML = `<div class="paper-grain shadow-card px-6 py-12 text-center font-serif text-xl italic text-muted-foreground">Niciun răspuns pentru acest filtru.</div>`;
      return;
    }

    repliesList.innerHTML = rows
      .map((r) => {
        const count = Math.max(1, r.guest_count);
        const guestLabel = r.attending ? `${count} ${count === 1 ? "persoană" : "persoane"}` : "";

        const detailsHtml = r.attending
          ? `
            <div class="reply-details">
              <div>
                <span class="block font-caps text-[11px] tracking-[0.2em] text-gold-deep uppercase">Însoțitori</span>
                <span class="font-serif text-lg text-ink">${r.guest_names ? esc(r.guest_names) : "—"}</span>
              </div>
              <div>
                <span class="block font-caps text-[11px] tracking-[0.2em] text-gold-deep uppercase">Alergii / diete</span>
                <span class="font-serif text-lg text-ink">${r.dietary ? esc(r.dietary) : "Fără mențiuni"}</span>
              </div>
              <div>
                <span class="block font-caps text-[11px] tracking-[0.2em] text-gold-deep uppercase">Autocar</span>
                <span class="font-serif text-lg text-ink">${r.shuttle ? "Da · Autocar Padova" : "Nu · Vin singuri"}</span>
              </div>
            </div>
          `
          : "";

        const noteHtml = r.message
          ? `<blockquote class="reply-note">„${esc(r.message)}”</blockquote>`
          : "";

        return `
          <article class="paper-grain shadow-card reply-card">
            <div class="reply-head">
              <h2 class="font-serif text-2xl text-burgundy">${esc(r.full_name)}</h2>
              <div class="reply-badges">
                <span class="reply-badge ${r.attending ? "reply-badge--yes" : "reply-badge--no"}">
                  ${r.attending ? "Confirmă" : "Nu poate ajunge"}
                </span>
                ${r.attending ? `<span class="reply-badge reply-badge--meta">${esc(guestLabel)}</span>` : ""}
                ${r.attending && r.shuttle ? `<span class="reply-badge reply-badge--meta">Autocar</span>` : ""}
                <span class="reply-badge reply-badge--meta">${esc(r.lang)}</span>
              </div>
            </div>
            ${detailsHtml}
            ${noteHtml}
            <p class="font-caps text-[11px] tracking-[0.2em] text-muted-foreground uppercase">${esc(formatDate(r.submitted_at))}</p>
          </article>
        `;
      })
      .join("");
  };

  const loadAndRender = async (password) => {
    const rows = await fetchReplies(password);
    allReplies = rows.sort((a, b) => Date.parse(b.submitted_at || 0) - Date.parse(a.submitted_at || 0));
    updateKPIs(allReplies);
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

  filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      activeFilter = btn.getAttribute("data-filter") || "all";
      filterBtns.forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
      renderReplies();
    });
  });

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
      refreshBtn.textContent = "Se actualizează…";
      try {
        await loadAndRender(activePassword);
      } finally {
        refreshBtn.disabled = false;
        refreshBtn.textContent = "Actualizează";
      }
    });
  }

  if (exportBtn) {
    exportBtn.addEventListener("click", () => {
      const headers = ["Data", "Nume", "Confirmă", "Persoane", "Însoțitori", "Alergii / diete", "Autocar", "Mesaj", "Limba"];
      const csvEsc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
      const lines = [
        headers.map(csvEsc).join(","),
        ...allReplies.map((r) =>
          [
            r.submitted_at,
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
      a.download = `catalina-bogdan-rsvps-${new Date().toISOString().slice(0, 10)}.csv`;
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
      if (passwordInput) passwordInput.value = "";
      dashboard.hidden = true;
      gateSection.hidden = false;
      if (passwordInput) passwordInput.focus();
    });
  }
})();
