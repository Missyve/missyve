const FR_CONFIG = {
  SPREADSHEET_ID: "PASTE_GOOGLE_SHEET_ID_HERE",
  RESPONSE_SHEET_NAME: "Founder Readiness v3",
  SENDER_NAME: "MissyVe"
};

function doPost(event) {
  if (event && event.parameter && event.parameter.formType === "workshopWaitlist") {
    return handleWorkshopWaitlist(event.parameter);
  }
  if (event && event.parameter && event.parameter.formType === "speakingInquiry") {
    return handleSpeakingInquiry(event.parameter);
  }
  if (event && event.parameter && event.parameter.formType === "projectInquiry") {
    return handleProjectInquiry(event.parameter);
  }
  if (event && event.parameter && ["hostInquiry", "sponsorInquiry"].includes(event.parameter.formType)) {
    return handlePartnerInquiry(event.parameter);
  }
  try {
    const payload = JSON.parse(event.postData.contents || "{}");
    validatePayload(payload);

    const sheet = getResponseSheet();
    appendResponse(sheet, payload);
    MailApp.sendEmail({
      to: payload.email,
      subject: `${payload.name}, your Founder Readiness report`,
      body: renderPlainText(payload),
      htmlBody: renderHtml(payload),
      name: FR_CONFIG.SENDER_NAME
    });

    return jsonResponse({ ok: true, attemptId: payload.attemptId });
  } catch (error) {
    return jsonResponse({ ok: false, error: String(error && error.message || error) });
  }
}

function handlePartnerInquiry(params) {
  try {
    if (params.website) return jsonResponse({ ok: true });
    if (typeof params.requestId !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(params.requestId)) {
      throw new Error("Invalid request.");
    }

    const host = params.formType === "hostInquiry";
    const fields = host
      ? ["name", "email", "organization", "members", "space", "timing", "notes", "_subject", "_honey", "requestId", "website"]
      : ["name", "email", "organization", "role", "interest", "notes", "_subject", "_honey", "requestId", "website"];
    const values = fields.map((field) => typeof params[field] === "string" ? params[field] : "");
    if (!params.name || !params.email || !params.organization) throw new Error("Required fields are missing.");
    if (!FR_CONFIG.SPREADSHEET_ID || FR_CONFIG.SPREADSHEET_ID === "PASTE_GOOGLE_SHEET_ID_HERE") {
      throw new Error("Set FR_CONFIG.SPREADSHEET_ID before deploying.");
    }

    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const spreadsheet = SpreadsheetApp.openById(FR_CONFIG.SPREADSHEET_ID);
      const sheetName = host ? "Host Inquiries" : "Sponsor Inquiries";
      const sheet = spreadsheet.getSheetByName(sheetName) || spreadsheet.insertSheet(sheetName);
      if (sheet.getLastRow() === 0) sheet.appendRow(["Submitted At", ...fields]);
      const safeCell = (value) => /^\s*[=+\-@]/.test(value) ? "'" + value : value;
      sheet.appendRow([new Date(), ...values.map(safeCell)]);
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

    MailApp.sendEmail({
      to: "melissa@missyve.co",
      replyTo: params.email,
      subject: `Spilling the Tea: ${host ? "Host" : "Sponsor"} – ${params.name}`,
      body: fields.map((field, index) => `${field}: ${values[index]}`).join("\n"),
      name: FR_CONFIG.SENDER_NAME
    });
    return jsonResponse({ ok: true, requestId: params.requestId });
  } catch (error) {
    console.error("Partner inquiry failed", error);
    return jsonResponse({ ok: false, error: String(error && error.message || error) });
  }
}

function handleProjectInquiry(params) {
  try {
    if (params.website_check) return jsonResponse({ ok: true });
    if (typeof params.requestId !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(params.requestId)) throw new Error("Invalid request.");
    const read = (key, max) => {
      const value = typeof params[key] === "string" ? params[key].trim() : "";
      if (value.length > max) throw new Error("A field is too long.");
      return value;
    };
    const name = read("name", 200);
    const email = read("email", 254).toLowerCase();
    const organization = read("organization", 200);
    const website = read("website", 300);
    const projectType = read("project_type", 60);
    const details = read("project_details", 5000);
    const timeline = read("timeline", 40);
    const budget = read("budget", 40);
    if (!name || !organization || !details || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Required fields are invalid.");
    if (!["Founder readiness program", "0→1 product strategy sprint", "Not sure yet"].includes(projectType)) throw new Error("Invalid project type.");
    if (!["Within a month", "1 to 3 months", "3 to 6 months", "Just exploring"].includes(timeline)) throw new Error("Invalid timeline.");
    if (!["Under $3,000", "$3,000 to $5,000", "$5,000 to $10,000", "$10,000+", "Not sure yet"].includes(budget)) throw new Error("Invalid budget.");

    const fields = ["Name", "Email", "Organization", "Website", "Project type", "Timeline", "Budget", "What they're working on"];
    const values = [name, email, organization, website, projectType, timeline, budget, details];
    if (FR_CONFIG.SPREADSHEET_ID && FR_CONFIG.SPREADSHEET_ID !== "PASTE_GOOGLE_SHEET_ID_HERE") {
      const lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        const spreadsheet = SpreadsheetApp.openById(FR_CONFIG.SPREADSHEET_ID);
        const sheet = spreadsheet.getSheetByName("Project Inquiries") || spreadsheet.insertSheet("Project Inquiries");
        if (sheet.getLastRow() === 0) sheet.appendRow(["Submitted At", ...fields]);
        const safeCell = (value) => /^\s*[=+\-@]/.test(value) ? "'" + value : value;
        sheet.appendRow([new Date(), ...values.map(safeCell)]);
        SpreadsheetApp.flush();
      } finally {
        lock.releaseLock();
      }
    }
    MailApp.sendEmail({
      to: "melissa@curaite.events",
      replyTo: email,
      subject: `Project inquiry: ${projectType} (${budget}) from ${organization}`,
      body: fields.map((field, index) => `${field}: ${values[index] || "Not provided"}`).join("\n"),
      name: FR_CONFIG.SENDER_NAME
    });
    return jsonResponse({ ok: true, requestId: params.requestId });
  } catch (error) {
    console.error("Project inquiry failed", error);
    return jsonResponse({ ok: false, error: String(error && error.message || error) });
  }
}

function handleSpeakingInquiry(params) {
  const requestId = typeof params.requestId === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(params.requestId)
    ? params.requestId : "";
  let ok = false;
  try {
    if (!requestId) throw new Error("Invalid request.");
    if (!params.website) {
      const read = (key, max) => {
        const value = typeof params[key] === "string" ? params[key].trim() : "";
        if (value.length > max) throw new Error("A field is too long.");
        return value;
      };
      const name = read("name", 200);
      const email = read("email", 254).toLowerCase();
      const organization = read("organization", 200);
      const date = read("eventDate", 10);
      const audience = read("audience", 30);
      const format = read("format", 30);
      const eventDetails = read("event_details", 5000);
      const notes = read("notes", 5000);
      const budget = read("speaking_budget", 60);
      if (!name || !organization || !eventDetails || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Required fields are invalid.");
      if (date && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date)) throw new Error("Invalid event date.");
      if (!["", "Under 25", "25 to 50", "50 to 100", "100+"].includes(audience)) throw new Error("Invalid audience size.");
      if (!["Keynote", "Workshop", "Fireside Chat", "Panel", "Class Lecture", "Podcast", "Not sure yet"].includes(format)) throw new Error("Invalid format.");
      const values = [name, email, organization, date, audience, format, eventDetails, notes];
      const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, JSON.stringify(values), Utilities.Charset.UTF_8);
      const key = "speaking:" + digest.map((byte) => ("0" + (byte & 255).toString(16)).slice(-2)).join("");
      const lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        const properties = PropertiesService.getScriptProperties();
        const now = Date.now();
        const existing = properties.getProperties();
        Object.keys(existing).forEach((item) => {
          if (item.startsWith("speaking:") && now - Number(existing[item]) >= 600000) properties.deleteProperty(item);
        });
        if (!existing[key] || now - Number(existing[key]) >= 600000) {
          MailApp.sendEmail({
            to: "melissa@curaite.events",
            replyTo: email,
            subject: "Speaking request from MissyVe",
            body: `Name: ${name}\nEmail: ${email}\nOrganization: ${organization}\nEvent date: ${date || "Not provided"}\nExpected audience size: ${audience || "Not provided"}\nFormat: ${format}\nSpeaking budget: ${budget || "Not provided"}\n\nTell me about your event:\n${eventDetails}\n\nLogistics:\n${notes || "Not provided"}`,
            name: FR_CONFIG.SENDER_NAME
          });
          properties.setProperty(key, String(now));
        }
      } finally {
        lock.releaseLock();
      }
    }
    ok = true;
  } catch (error) {
    console.error("Speaking inquiry failed", error);
  }
  const message = JSON.stringify({ type: "speakingInquiryResult", requestId, ok }).replace(/</g, "\\u003c");
  return HtmlService.createHtmlOutput(
    '<!doctype html><html><body><script>window.top.postMessage(' + message + ', "https://missyve.co");</script></body></html>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function handleWorkshopWaitlist(params) {
  const requestId = typeof params.requestId === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(params.requestId)
    ? params.requestId : "";
  let result;
  try {
    if (!requestId) throw new Error("Invalid request.");
    if (params.website) {
      result = { ok: true };
    } else {
      const name = typeof params.name === "string" ? params.name.trim() : "";
      const email = typeof params.email === "string" ? params.email.trim().toLowerCase() : "";
      const community = typeof params.community === "string" ? params.community : "";
      const communities = ["", "Creative Collective", "Round Rock Chamber", "Capital Factory", "FIESTA", "Other", "None of these"];
      if (!name || name.length > 200) throw new Error("Please enter a valid name.");
      if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Please enter a valid email address.");
      if (!communities.includes(community)) throw new Error("Please select a valid community.");

      const lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        if (!FR_CONFIG.SPREADSHEET_ID || FR_CONFIG.SPREADSHEET_ID === "PASTE_GOOGLE_SHEET_ID_HERE") {
          throw new Error("The waitlist is not configured.");
        }
        const spreadsheet = SpreadsheetApp.openById(FR_CONFIG.SPREADSHEET_ID);
        const sheet = spreadsheet.getSheetByName("Workshop Waitlist") || spreadsheet.insertSheet("Workshop Waitlist");
        if (sheet.getLastRow() === 0) sheet.appendRow(["Submitted At", "Name", "Email", "Community"]);
        const lastRow = sheet.getLastRow();
        const emails = lastRow > 1 ? sheet.getRange(2, 3, lastRow - 1, 1).getValues() : [];
        if (!emails.some((row) => String(row[0]).trim().toLowerCase() === email)) {
          const safeCell = (value) => /^[=+\-@]/.test(value) ? "'" + value : value;
          sheet.appendRow([new Date(), safeCell(name), safeCell(email), safeCell(community)]);
        }
        SpreadsheetApp.flush();
      } finally {
        lock.releaseLock();
      }
      result = { ok: true };
    }
  } catch (error) {
    console.error("Workshop waitlist submission failed", error);
    result = { ok: false };
  }
  const message = JSON.stringify({ type: "workshopWaitlistResult", requestId, ok: result.ok }).replace(/</g, "\\u003c");
  return HtmlService.createHtmlOutput(
    '<!doctype html><html><body><script>window.top.postMessage(' + message + ', "https://missyve.co");</script></body></html>'
  ).setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function validatePayload(payload) {
  if (payload.schemaVersion !== 3) throw new Error("Unsupported report schema.");
  if (!payload.attemptId) throw new Error("Missing attemptId.");
  if (!payload.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) throw new Error("A valid recipient email is required.");
}

function getResponseSheet() {
  if (!FR_CONFIG.SPREADSHEET_ID || FR_CONFIG.SPREADSHEET_ID === "PASTE_GOOGLE_SHEET_ID_HERE") {
    throw new Error("Set FR_CONFIG.SPREADSHEET_ID before deploying.");
  }
  const spreadsheet = SpreadsheetApp.openById(FR_CONFIG.SPREADSHEET_ID);
  return spreadsheet.getSheetByName(FR_CONFIG.RESPONSE_SHEET_NAME) || spreadsheet.insertSheet(FR_CONFIG.RESPONSE_SHEET_NAME);
}

function appendResponse(sheet, payload) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      "Submitted At", "Attempt ID", "Mode", "Name", "Email", "Starting Number %", "Baseline Score %",
      "Final Score %", "Gap From Starting %", "Gap From Baseline %", "Profile", "Capacity Constraint",
      "Empty Support Seats", "Unvalidated Partner Items", "Section Reflections", "Full Payload JSON"
    ]);
  }

  const partnerItems = (payload.partner && payload.partner.unvalidatedItems || []).map((item) => `${item.question}: ${item.answer}`).join(" | ");
  const reflections = Object.entries(payload.sectionReflections || {}).map(([section, answer]) => `${section}: ${answer}`).join(" | ");
  const constraint = payload.capacity && payload.capacity.constraint;
  sheet.appendRow([
    payload.submittedAt || new Date().toISOString(),
    payload.attemptId,
    payload.mode || "self-paced",
    payload.name || "",
    payload.email,
    payload.startingNumberPct,
    payload.baselineScorePct,
    payload.finalScorePct,
    payload.gapFromStartingNumberPct,
    payload.gapFromBaselinePct,
    profileLabel(payload),
    constraint ? `${constraint.name} (${constraint.score}/5)` : "",
    (payload.emptySupportSeats || []).join(", "),
    partnerItems,
    reflections,
    JSON.stringify(payload)
  ]);
}

function renderPlainText(payload) {
  const lines = [
    `Founder Readiness Report for ${payload.name}`,
    "",
    `Final readiness score: ${finalScore(payload)}%`,
    "No founder is ever 100% ready. A gap between how ready you felt and how you scored isn't a verdict. It's your map.",
    `Starting number: ${startingNumber(payload)}%`,
    `Gap from starting number: ${signed(payload.gapFromStartingNumberPct ?? payload.gap)} points`,
    payload.baselineScorePct === null || payload.baselineScorePct === undefined ? "" : `Previous score baseline: ${payload.baselineScorePct}% (${signed(payload.gapFromBaselinePct)} points)`,
    `Profile: ${profileLabel(payload)}`,
    "",
    "SECTION SCORES",
    ...(payload.sectionScores || []).map((item) => `${item.title}: ${item.pct}%`),
    ...(payload.retakeModuleScores || []).map((item) => `${item.title} (retake): ${item.pct}%`),
    "",
    "SECTION ANSWERS",
    ...(payload.sectionAnswers || []).flatMap((section) => [
      `${section.title} (${section.scorePct}%)`,
      ...(section.answers || []).map((item) => `${answerQuestionLabel(item)}: ${Array.isArray(item.answer) ? item.answer.join(", ") : item.answer}`)
    ]),
    "",
    "CAPACITY INVENTORY",
    ...(payload.capacity && payload.capacity.inventory || []).map((item) => `${item.name}: ${item.score}/5`),
    `Constraint: ${payload.capacity && payload.capacity.constraint ? `${payload.capacity.constraint.name} (${payload.capacity.constraint.score}/5)` : "Not available"}`,
    `Hours spent last month: ${payload.capacity && payload.capacity.hoursLastMonth || "Not provided"}`,
    `Runway: ${payload.capacity && payload.capacity.runwayMonths || "Not provided"}`,
    `30-Day Experiment: ${payload.capacity && payload.capacity.homework || ""}`,
    "",
    "SUPPORT MAP",
    ...(payload.supportMap || []).map((item) => `${item.seat}: ${item.status || "Not provided"}`),
    `Empty seats to fill before launch: ${(payload.emptySupportSeats || []).join(", ") || "None"}`,
    "",
    "CO-FOUNDER / PARTNER ITEMS TO VALIDATE",
    ...(payload.partner && payload.partner.unvalidatedItems || []).map((item) => `${item.question}: ${item.answer}`),
    "",
    "MISSING % SUMMARY",
    ...missing30Lines(payload.missing30Summary),
    "",
    `First assignment: ${firstAssignment(payload)}`,
    "",
    "Your next step: read Cowgirl Power",
    "Gay Gaddis's book is the companion to everything we covered. It's honest, practical, and written by a founder who built her company the hard way.",
    "Order the book: https://www.amazon.com/Cowgirl-Power-Kick-Business-Life/dp/1478948213",
    "",
    "Bring this report. In 30 minutes we'll pick your biggest gap and the first person you need to recruit to fill it.",
    "Book your free 30-minute session.",
    payload.bookingUrl || ""
  ];
  return lines.filter((line) => line !== null && line !== undefined).join("\n");
}

function renderHtml(payload) {
  const NAVY = "#142033", GOLD = "#C6A15B", CREAM = "#F5EFE3", MUTED = "#6B6556";
  const h2 = (text) => `<h2 style="margin:32px 0 10px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:${MUTED}">${escapeHtml(text)}</h2>`;
  const h3 = (text) => `<h3 style="margin:20px 0 6px;font-family:Arial,sans-serif;font-size:15px;color:${NAVY}">${text}</h3>`;
  const list = (items) => `<ul style="margin:0 0 8px;padding-left:20px">${items.join("")}</ul>`;
  const bar = (title, pct) => `<tr><td style="padding:8px 0 0;font-family:Arial,sans-serif;font-size:14px;color:${NAVY}">${escapeHtml(title)}</td><td align="right" style="padding:8px 0 0;font-family:Arial,sans-serif;font-size:14px;font-weight:bold;color:${NAVY}">${escapeHtml(pct)}%</td></tr><tr><td colspan="2" style="padding:4px 0 6px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#E9E1D0"><tr><td width="${Math.max(0, Math.min(100, Number(pct) || 0))}%" style="background:${GOLD};height:6px;line-height:6px;font-size:0">&nbsp;</td><td style="height:6px;line-height:6px;font-size:0">&nbsp;</td></tr></table></td></tr>`;
  const box = (heading, text) => `<div style="margin:20px 0;padding:16px 18px;background:#FAF6EC;border-left:3px solid ${GOLD}"><p style="margin:0 0 6px;font-weight:bold;color:${NAVY}">${escapeHtml(heading)}</p><p style="margin:0">${text}</p></div>`;

  const sections = payload.sectionScores || [];
  const retakes = payload.retakeModuleScores || [];
  const scoreRows = [...sections, ...retakes].filter((item) => item.pct !== null && item.pct !== undefined).map((item) => bar(item.title, item.pct)).join("");
  const strengths = (payload.strengths || []).map((item) => `<li>${escapeHtml(item)}</li>`);
  const focusAreas = (payload.focusAreas || payload.focus || []).map((item) => `<li>${escapeHtml(item)}</li>`);

  const missing = payload.missing30Summary || {};
  const missingRows = [
    missing.mindsetAnswer ? `<li><strong>MINDSET</strong><br>${escapeHtml(missing.mindsetAnswer)}</li>` : "",
    ...Object.entries(missing.sectionReflections || {}).filter(([, answer]) => answer).map(([section, answer]) => `<li><strong>${escapeHtml(section.toUpperCase())}</strong><br>${escapeHtml(answer)}</li>`),
    `<li><strong>Capacity constraint</strong><br>${missing.capacityConstraint ? `${escapeHtml(missing.capacityConstraint.name)} (${escapeHtml(missing.capacityConstraint.score)}/5)` : "Not identified"}</li>`,
    `<li><strong>Empty Support seats</strong><br>${escapeHtml((missing.emptySupportSeats || []).join(", ") || "None")}</li>`,
    ...(missing.unvalidatedPartnerItems || []).map((item) => `<li><strong>${escapeHtml(item.question)}</strong><br>${escapeHtml(item.answer)}</li>`)
  ].filter(Boolean);

  const sectionAnswerBlocks = (payload.sectionAnswers || []).map((section) => h3(`${escapeHtml(section.title)} (${escapeHtml(section.scorePct)}%)`) + list((section.answers || []).map((item) => `<li style="margin-bottom:8px"><strong>${escapeHtml(answerQuestionLabel(item))}</strong><br>${escapeHtml(Array.isArray(item.answer) ? item.answer.join(", ") : item.answer)}</li>`))).join("");
  const capacityRows = (payload.capacity && payload.capacity.inventory || []).map((item) => `<li>${escapeHtml(item.name)}: ${escapeHtml(item.score)}/5</li>`);
  const supportRows = (payload.supportMap || []).map((item) => `<li>${escapeHtml(item.seat)}: ${escapeHtml(item.status || "Not provided")}</li>`);
  const partnerRows = (payload.partner && payload.partner.unvalidatedItems || []).map((item) => `<li><strong>${escapeHtml(item.question)}</strong><br>${escapeHtml(item.answer)}</li>`);
  const constraint = payload.capacity && payload.capacity.constraint;
  const emptySeats = (payload.emptySupportSeats || []).join(", ") || "None";
  const bookingUrl = safeLink(payload.bookingUrl);
  const baselineLine = payload.baselineScorePct === null || payload.baselineScorePct === undefined ? "" : `<p style="margin:8px 0 0">Change from your previous score baseline (${escapeHtml(payload.baselineScorePct)}%): ${escapeHtml(signed(payload.gapFromBaselinePct))} points.</p>`;

  return `<div style="background:${CREAM};padding:24px 12px;font-family:Georgia,serif;color:${NAVY};line-height:1.6">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border-top:4px solid ${GOLD};padding:32px 28px">
    <p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:13px;color:${MUTED}">MissyVe Founder Readiness</p>
    <h1 style="margin:0 0 12px;font-size:30px;line-height:1.2;color:${NAVY}">${escapeHtml(payload.name)}, you're ${/^[aeiou]/i.test(profileLabel(payload)) ? "an" : "a"} ${escapeHtml(profileLabel(payload) || "founder in the making")}</h1>
    <p style="margin:0;font-size:56px;line-height:1.1;color:${GOLD}">${escapeHtml(finalScore(payload))}%</p>
    <p style="margin:0 0 16px;font-family:Arial,sans-serif;font-size:14px;color:${MUTED}">overall readiness</p>
    <p>No founder is ever 100% ready. A gap between how ready you felt and how you scored isn't a verdict. It's your map.</p>
    <p style="margin:0">Starting number: <strong>${escapeHtml(startingNumber(payload))}%</strong>. Final score: <strong>${escapeHtml(finalScore(payload))}%</strong>. Gap: <strong>${escapeHtml(signed(payload.gapFromStartingNumberPct ?? payload.gap))} points</strong>.</p>
    ${baselineLine}
    <p>${escapeHtml(profileSummary(payload))}</p>

    ${h2("Your missing %")}${list(missingRows)}
    ${box("Your first assignment: missing %", escapeHtml(firstAssignment(payload)))}
    ${box("30-Day Experiment", escapeHtml(payload.capacity && payload.capacity.homework || "Live the schedule your audit says you'll need for 30 days before committing years."))}

    ${h2("Readiness by dimension")}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tbody>${scoreRows}</tbody></table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:20px"><tr>
      <td valign="top" width="50%"><p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:${MUTED}">Your strengths</p>${list(strengths)}</td>
      <td valign="top" width="50%"><p style="margin:0 0 6px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:${MUTED}">Focus areas</p>${list(focusAreas)}</td>
    </tr></table>

    <div style="margin:28px 0 20px;padding:18px 20px;background:#0F1B33;border-left:3px solid ${GOLD};color:#F5F0E3">
      <p style="margin:0 0 8px;font-family:Arial,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#E3CD9A">Your next step: read Cowgirl Power</p>
      <p style="margin:0 0 12px;color:#F5F0E3">Gay Gaddis's book is the companion to everything we covered. It's honest, practical, and written by a founder who built her company the hard way.</p>
      <p style="margin:0"><a href="https://www.amazon.com/Cowgirl-Power-Kick-Business-Life/dp/1478948213" target="_blank" rel="noopener noreferrer" style="color:#E3CD9A;font-family:Arial,sans-serif;font-weight:bold">Order the book</a></p>
    </div>

    <p>Bring this report. In 30 minutes we'll pick your biggest gap and the first person you need to recruit to fill it.</p>
    <p style="margin:16px 0"><a href="${escapeHtml(bookingUrl)}" style="background:${GOLD};color:#0A1220;text-decoration:none;padding:12px 20px;border-radius:5px;display:inline-block;font-family:Arial,sans-serif;font-size:14px;font-weight:bold">Book your free 30-minute session.</a></p>
    <p>${escapeHtml(payload.next || "")}</p>
    ${h2("In 30 days")}<p style="margin:0">Retake in 30 days with tonight's ${escapeHtml(finalScore(payload))}% score as your baseline. The retake adds Leadership and Daily Rhythm.</p>

    <hr style="border:none;border-top:1px solid #E9E1D0;margin:36px 0 0">
    ${h2("Full breakdown")}
    ${h3("Your answers by section")}${sectionAnswerBlocks}
    ${h3("Capacity inventory")}${list(capacityRows)}
    <p style="margin:0 0 6px"><strong>Constraint:</strong> ${constraint ? `${escapeHtml(constraint.name)} (${escapeHtml(constraint.score)}/5)` : "Not available"}</p>
    <p style="margin:0"><strong>Hours last month:</strong> ${escapeHtml(payload.capacity && payload.capacity.hoursLastMonth || "Not provided")}<br><strong>Runway:</strong> ${escapeHtml(payload.capacity && payload.capacity.runwayMonths || "Not provided")}<br><strong>When work has no owner:</strong> ${escapeHtml(payload.capacity && payload.capacity.unownedWorkResponse || "Not provided")}</p>
    ${h3("Support map")}${list(supportRows)}
    <p style="margin:0"><strong>Gaps to fill before launch:</strong> ${escapeHtml(emptySeats)}</p>
    ${h3("Co-founder / partner items to validate")}${list(partnerRows.length ? partnerRows : ["<li>No unvalidated items reported.</li>"])}

    <p style="margin:32px 0 0;font-style:italic;color:${MUTED}">"The biggest risk in entrepreneurship is not that your startup fails. The biggest risk is becoming disconnected from yourself while trying to build it."</p>
    <p style="margin:24px 0 0;font-family:Arial,sans-serif;font-size:14px">Melissa Wood<br>MissyVe | <a href="mailto:melissa@missyve.co">melissa@missyve.co</a></p>
  </div>
</div>`;
}

function answerQuestionLabel(item) {
  return item.id === "why-reflection" || item.id === "reality-reflection" ? "Your reflection" : item.question;
}

function profileData(payload) {
  return payload.profileDetails || (payload.profile && typeof payload.profile === "object" ? payload.profile : {});
}

function profileLabel(payload) {
  const profile = profileData(payload);
  return profile.label || (typeof payload.profile === "string" ? payload.profile : "");
}

function profileSummary(payload) {
  return profileData(payload).summary || payload.summary || "";
}

function finalScore(payload) {
  return payload.finalScorePct ?? payload.score;
}

function startingNumber(payload) {
  return payload.startingNumberPct ?? payload.felt;
}

function firstAssignment(payload) {
  return payload.firstAssignment || payload.assignment || "Choose one item from your missing % and make it your first concrete step.";
}

function missing30Lines(summary) {
  if (!summary) return ["No missing % findings were submitted."];
  const constraint = summary.capacityConstraint;
  return [
    `MINDSET: ${summary.mindsetAnswer || "No response"}`,
    ...Object.entries(summary.sectionReflections || {}).filter(([, answer]) => answer).map(([section, answer]) => `${section.toUpperCase()}: ${answer}`),
    `Capacity constraint: ${constraint ? `${constraint.name} (${constraint.score}/5)` : "Not identified"}`,
    `Empty Support seats: ${(summary.emptySupportSeats || []).join(", ") || "None"}`,
    ...(summary.unvalidatedPartnerItems || []).map((item) => `${item.question}: ${item.answer}`)
  ];
}

function safeLink(value) {
  const url = String(value || "");
  return /^(https:\/\/|mailto:)/i.test(url) ? url : "mailto:melissa@missyve.co";
}

function escapeHtml(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function signed(value) {
  const number = Number(value || 0);
  return `${number >= 0 ? "+" : ""}${number}`;
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}