/**
 * Bogdan & Cătălina · 28.05.2027 — Zero-Supabase RSVP Backend
 * Host: Free Google Sheets + Google Apps Script Web App
 *
 * Security:
 *  - Guests can ONLY submit new RSVPs (action: "submit").
 *  - Viewing all replies (action: "list") requires your private SALON_PASSWORD,
 *    verified strictly on Google's server (never exposed in your public HTML/JS).
 */

const SHEET_NAME = "RSVPs";

/**
 * Set your private password in Apps Script -> Project Settings -> Script Properties
 * as key: SALON_PASSWORD (recommended), OR replace the fallback string below.
 */
function getSalonPassword_() {
  const prop = PropertiesService.getScriptProperties().getProperty("SALON_PASSWORD");
  return prop || "CHANGE-ME-TO-YOUR-SECRET-PASSWORD";
}

/**
 * Optional: Set NOTIFY_EMAIL in Script Properties to receive a warm email
 * every time a guest submits an RSVP. Leave blank to disable email alerts.
 */
function getNotifyEmail_() {
  return PropertiesService.getScriptProperties().getProperty("NOTIFY_EMAIL") || "";
}

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      "id",
      "submitted_at",
      "full_name",
      "attending",
      "guest_count",
      "guest_names",
      "dietary",
      "shuttle",
      "message",
      "lang"
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = body.action || "submit";

    /* 1. PRIVATE REPLIES SALON — SERVER-CHECKED PASSWORD */
    if (action === "list") {
      const provided = String(body.password || "");
      const expected = getSalonPassword_();
      if (!provided || provided !== expected) {
        return jsonOut_({ ok: false, error: "unauthorized" });
      }

      const sheet = getOrCreateSheet_();
      const values = sheet.getDataRange().getValues();
      if (values.length <= 1) {
        return jsonOut_({ ok: true, replies: [] });
      }

      const headers = values[0];
      const replies = values.slice(1).map(function (row) {
        const obj = {};
        headers.forEach(function (h, i) {
          obj[h] = row[i];
        });
        return obj;
      });

      return jsonOut_({ ok: true, replies: replies });
    }

    /* 2. PUBLIC GUEST RSVP SUBMISSION */
    const fullName = String(body.full_name || "").trim().slice(0, 120);
    if (!fullName || typeof body.attending !== "boolean") {
      return jsonOut_({ ok: false, error: "invalid_payload" });
    }

    const attending = Boolean(body.attending);
    const guestCount = attending ? Math.min(10, Math.max(1, Number(body.guest_count) || 1)) : 0;
    const guestNames = attending ? String(body.guest_names || "").trim().slice(0, 600) : "";
    const dietary = attending ? String(body.dietary || "").trim().slice(0, 600) : "";
    const shuttle = attending ? Boolean(body.shuttle) : false;
    const message = String(body.message || "").trim().slice(0, 1500);
    const lang = String(body.lang || "ro").slice(0, 5);
    const id = String(body.id || "rsvp_" + Date.now());
    const submittedAt = new Date().toISOString();

    const sheet = getOrCreateSheet_();
    sheet.appendRow([
      id,
      submittedAt,
      fullName,
      attending,
      guestCount,
      guestNames,
      dietary,
      shuttle,
      message,
      lang
    ]);

    const notifyEmail = getNotifyEmail_();
    if (notifyEmail) {
      const status = attending ? "Attending (" + guestCount + ")" : "Declining";
      MailApp.sendEmail({
        to: notifyEmail,
        subject: "New Wedding RSVP — " + fullName + " (" + status + ")",
        body: [
          "Guest: " + fullName,
          "Status: " + status,
          attending ? "Companions: " + (guestNames || "—") : "",
          attending ? "Dietary / Allergies: " + (dietary || "—") : "",
          attending ? "Shuttle: " + (shuttle ? "Yes" : "No") : "",
          "Message: " + (message || "—"),
          "Language: " + lang.toUpperCase()
        ]
          .filter(Boolean)
          .join("\n")
      });
    }

    return jsonOut_({ ok: true, id: id });
  } catch (err) {
    return jsonOut_({ ok: false, error: "server_error" });
  }
}
