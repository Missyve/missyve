(() => {
  const BOOKING_URL = "https://calendly.com/melissawood-missyve/30min";
  const BUDGETS = ["Under $3,000", "$3,000 to $5,000", "$5,000 to $10,000", "$10,000+", "Not sure yet"];
  const PROJECT_TYPES = ["Founder readiness program", "0→1 product strategy sprint", "Not sure yet"];
  const TIMELINES = ["Within a month", "1 to 3 months", "3 to 6 months", "Just exploring"];

  function track(name, params) {
    if (typeof window.gtag === "function") window.gtag("event", name, params || {});
  }

  function sendProjectInquiry(data) {
    const endpoint = window.MISSYVE_APPS_SCRIPT_ENDPOINT;
    if (!endpoint) return Promise.reject(new Error("The project inquiry service is not configured."));
    const fields = ["name", "email", "organization", "website", "project_type", "project_details", "timeline", "budget"];
    const submission = new URLSearchParams();
    for (const field of fields) submission.append(field, String(data[field] || ""));
    submission.append("requestId", window.crypto.randomUUID());
    submission.append("website_check", data._honey || "");
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 30000);
    return fetch(`${endpoint}?formType=projectInquiry`, {
      method: "POST",
      mode: "no-cors",
      body: submission,
      signal: controller.signal
    }).then(() => undefined).finally(() => window.clearTimeout(timeoutId));
  }

  function init() {
    const hero = document.querySelector("main.hero");
    if (!hero) {
      console.error("Projects section could not be added: homepage not found.");
      return;
    }

    const style = document.createElement("style");
    style.textContent = `
      .hero-actions{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:center;gap:clamp(16px,3vw,28px);margin-top:28px}
      .hero-path{display:flex;flex-direction:column;align-items:center;gap:10px}
      .hero-path-label{margin:0;color:var(--gold-300);font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
      .hero .hero-actions .fr-assessment{margin:0;background:transparent;color:var(--cream-100);border:1px solid var(--gold-500)}
      .hero .hero-actions .fr-assessment:hover:not(:disabled){background:rgba(189,146,80,.12)}
      .hero-actions .projects-hero-cta{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:auto;margin:0;padding:12px 20px;text-decoration:none}
      .projects{width:100%;margin-top:clamp(56px,8vw,88px);text-align:left;scroll-margin-top:24px}
      .projects-eyebrow{margin:0 0 12px;color:var(--gold-300);font-size:10px;font-weight:600;letter-spacing:.14em;text-transform:uppercase}
      .projects h2{margin:0 0 14px;color:var(--cream-100);font-family:'Hanken Grotesk',sans-serif;font-size:clamp(1.6rem,2.7vw,2rem);line-height:1.12}
      .projects-intro{max-width:680px;margin:0;color:rgba(245,240,227,.85);font-size:15px;line-height:1.7}
      .projects-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:clamp(28px,4vw,40px)}
      .project-card{display:flex;flex-direction:column;padding:clamp(22px,3vw,30px);border:1px solid var(--line);border-radius:8px;background:rgba(255,255,255,.025)}
      .project-card:first-child{border-top:3px solid var(--gold-500)}
      .project-card:last-child{border-top:3px solid var(--gold-500)}
      .project-for{margin:0 0 18px;color:var(--gold-300);font-size:10px;font-weight:600;letter-spacing:.12em;line-height:1.6;text-transform:uppercase}
      .project-card h3{margin:0 0 12px;color:var(--cream-100);font-family:'Fraunces',serif;font-size:clamp(1.3rem,2.2vw,1.55rem);font-weight:500;line-height:1.25}
      .project-card .project-price{margin:-4px 0 14px;color:var(--gold-300);font-size:13px;font-weight:600;letter-spacing:.02em}
      .project-card p{margin:0;color:var(--cream-100);font-size:14px;line-height:1.7}
      .project-card ul{margin:18px 0 0;padding:0;list-style:none}
      .project-card li{position:relative;padding:7px 0 7px 18px;color:rgba(245,240,227,.85);font-size:13px;line-height:1.55;border-top:1px solid rgba(189,146,80,.18)}
      .project-card li::before{content:"";position:absolute;left:0;top:14px;width:6px;height:6px;border-radius:50%;background:var(--gold-500)}
      .project-note{margin-top:auto!important;padding-top:16px;color:rgba(245,240,227,.6)!important;font-size:12px!important}
      .projects-footer{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:20px;margin-top:20px;padding:clamp(20px,3vw,26px) clamp(22px,3vw,30px);border:1px solid var(--line);border-radius:8px}
      .projects-price{margin:0;color:var(--cream-100);font-family:'Fraunces',serif;font-size:clamp(1.15rem,2vw,1.35rem);font-weight:500}
      .projects-proof{margin:6px 0 0;color:rgba(245,240,227,.7);font-size:13px;line-height:1.6}
      .projects-actions{display:flex;flex-wrap:wrap;align-items:center;gap:18px}
      .projects-actions .submit-btn{width:auto;margin:0;padding:13px 22px}
      .projects-actions .cta{opacity:1;animation:none}
      .project-dialog{width:calc(100% - 32px);max-width:540px;max-height:calc(100dvh - 32px);padding:36px 32px 30px;border:1px solid var(--line);border-radius:10px;background:var(--navy-800);color:var(--cream-100);box-shadow:0 24px 60px rgba(0,0,0,.45)}
      .project-dialog::backdrop{background:rgba(0,0,0,.72)}
      .project-dialog .field select{width:100%;padding:10px 12px;border:1px solid var(--line);border-radius:6px;background:var(--navy-800);color:var(--cream-100);font:inherit;font-size:16px}
      .project-dialog .field input,.project-dialog .field textarea{font-size:16px}
      .project-dialog .field .fr-hint-left{margin-bottom:10px}
      .project-dialog :focus-visible{outline:2px solid var(--gold-300);outline-offset:3px}
      .project-dialog [hidden]{display:none}
      .project-dialog .form-error a,.project-budget-note a{color:var(--gold-300)}
      .project-budget-note{margin:-4px 0 14px;padding:10px 12px;border-left:2px solid var(--gold-500);color:rgba(245,240,227,.85);font-size:13px;line-height:1.6}
      @media(max-width:700px){.projects-grid{grid-template-columns:1fr}.projects-footer{flex-direction:column;align-items:flex-start}}
      @media(max-width:520px){.project-dialog{padding:32px 20px 24px}.hero-actions{flex-direction:column;align-items:stretch;gap:24px;width:100%}.hero-path{width:100%}.hero-actions .submit-btn{width:100%}}
    `;
    document.head.append(style);

    // Hero: a projects button beside the assessment button.
    const assessment = hero.querySelector(".fr-assessment");
    if (assessment) {
      const actions = document.createElement("div");
      actions.className = "hero-actions";
      const projectsLink = document.createElement("a");
      projectsLink.className = "submit-btn projects-hero-cta";
      projectsLink.href = "#projects";
      projectsLink.innerHTML = 'Explore projects <span aria-hidden="true">&rarr;</span>';
      projectsLink.addEventListener("click", () => track("projects_hero_click"));
      const path = (label, button) => {
        const wrap = document.createElement("div");
        wrap.className = "hero-path";
        const text = document.createElement("p");
        text.className = "hero-path-label";
        text.textContent = label;
        wrap.append(text, button);
        return wrap;
      };
      assessment.before(actions);
      actions.append(
        path("For programs and teams", projectsLink),
        path("For founders", assessment)
      );
    }

    const section = document.createElement("section");
    section.className = "projects";
    section.id = "projects";
    section.setAttribute("aria-labelledby", "projects-title");
    section.innerHTML = `
      <p class="projects-eyebrow">Work with me</p>
      <h2 id="projects-title">Projects for the programs and teams building what's next</h2>
      <p class="projects-intro">I take on a small number of fixed-scope projects. Each one starts with a clear question and ends with something your team can act on, using the same Venture Validation Framework I use with founders.</p>
      <div class="projects-grid">
        <article class="project-card">
          <p class="project-for">For accelerators, universities, chambers and founder communities</p>
          <h3>Founder Readiness Programs</h3>
          <p class="project-price">From $3,000</p>
          <p>Bring the Venture Validation Framework to your founders. I lead hands-on workshops, your cohort takes the readiness assessment before and after, and your team gets a clear picture of where your founders are strong and where they need support.</p>
          <ul>
            <li>Workshop or series, in person or virtual</li>
            <li>Before and after readiness assessment for every participant</li>
            <li>Cohort readiness report for your program team</li>
            <li>Recommendations for programming and founder support</li>
          </ul>
        </article>
        <article class="project-card">
          <p class="project-for">For funded founders and companies exploring something new</p>
          <h3>0→1 Product Strategy Sprint</h3>
          <p class="project-price">From $5,000</p>
          <p>Turn a promising idea into a plan your team can build. Over two to four weeks we pressure-test the opportunity, define the MVP and map the path to market, using quick AI prototypes when they help answer the question.</p>
          <ul>
            <li>Opportunity and risk assessment</li>
            <li>MVP scope and priorities</li>
            <li>Prototype where it helps test the idea</li>
            <li>Roadmap and recommended next steps</li>
          </ul>
          <p class="project-note">Engineering and build work are scoped separately.</p>
        </article>
      </div>
      <div class="projects-footer">
        <div>
          <p class="projects-price">Programs from $3,000. Sprints from $5,000.</p>
          <p class="projects-proof">Most recently, I took Curaite from idea to 3,400 users in its first three weeks.</p>
        </div>
        <div class="projects-actions">
          <button class="submit-btn projects-open" type="button" aria-haspopup="dialog">Start a project conversation</button>
          <a class="cta projects-call" href="${BOOKING_URL}" target="_blank" rel="noopener noreferrer">Or book a 30-minute call <span aria-hidden="true">&rarr;</span></a>
        </div>
      </div>`;

    const anchor = hero.querySelector("#workshop-series") || hero.querySelector(".about") || hero.querySelector(".portfolio");
    if (anchor) anchor.before(section);
    else hero.append(section);

    section.querySelector(".projects-call").addEventListener("click", () => track("projects_book_call_click"));

    const dialog = document.createElement("dialog");
    dialog.className = "project-dialog";
    dialog.setAttribute("aria-labelledby", "project-dialog-title");
    const option = (value) => `<option>${value}</option>`;
    dialog.innerHTML = `
      <button class="modal-close" type="button" aria-label="Close project inquiry">&times;</button>
      <h2 class="modal-title" id="project-dialog-title">Start a project conversation</h2>
      <div class="project-form-content">
        <p class="modal-eyebrow">Project inquiry</p>
        <form id="projectForm">
          <label class="field"><span>Name</span><input type="text" name="name" autocomplete="name" maxlength="200" required></label>
          <label class="field"><span>Email</span><input type="email" name="email" autocomplete="email" maxlength="254" required></label>
          <label class="field"><span>Company or organization</span><input type="text" name="organization" autocomplete="organization" maxlength="200" required></label>
          <label class="field"><span>Website (optional)</span><input type="text" inputmode="url" name="website" autocomplete="url" maxlength="300" placeholder="yourcompany.com"></label>
          <label class="field"><span>What kind of project?</span><select name="project_type" required><option value="">Select one</option>${PROJECT_TYPES.map(option).join("")}</select></label>
          <div class="field">
            <label for="project-details"><span>What are you working on?</span></label>
            <p class="fr-hint fr-hint-left" id="project-details-hint">The idea, program or decision in front of you, and what you'd want to walk away with.</p>
            <textarea id="project-details" name="project_details" rows="4" maxlength="5000" required aria-describedby="project-details-hint"></textarea>
          </div>
          <label class="field"><span>Timeline</span><select name="timeline" required><option value="">Select a timeline</option>${TIMELINES.map(option).join("")}</select></label>
          <label class="field"><span>Budget</span><select name="budget" required><option value="">Select a budget range</option>${BUDGETS.map(option).join("")}</select></label>
          <p class="project-budget-note" hidden>Programs start at $3,000 and sprints at $5,000. If that's more than you're planning, the <a href="#workshop-series">Spilling the Tea workshops</a> or the free readiness assessment may be a better place to start. You're still welcome to send this.</p>
          <input type="text" name="_honey" tabindex="-1" autocomplete="off" hidden>
          <button type="submit" class="submit-btn">Send inquiry</button>
          <p class="form-error" role="alert"></p>
        </form>
        <p class="fr-hint fr-hint-left">Intro calls are for understanding your goals and seeing if we're a good fit. I reply within two business days.</p>
      </div>
      <div class="modal-success" role="status" tabindex="-1" hidden>
        <p class="success-title">Inquiry sent</p>
        <p class="success-text">Thank you. I'll be in touch within two business days. If you'd rather talk sooner, <a href="${BOOKING_URL}" target="_blank" rel="noopener noreferrer">book a 30-minute call</a>.</p>
      </div>`;
    document.body.append(dialog);

    const form = dialog.querySelector("#projectForm");
    const content = dialog.querySelector(".project-form-content");
    const confirmation = dialog.querySelector(".modal-success");
    const error = form.querySelector(".form-error");
    const submit = form.querySelector('button[type="submit"]');
    const budgetNote = form.querySelector(".project-budget-note");
    const openButton = section.querySelector(".projects-open");

    openButton.addEventListener("click", () => {
      if (dialog.open) return;
      if (!confirmation.hidden) {
        confirmation.hidden = true;
        content.hidden = false;
      }
      track("projects_inquiry_open");
      dialog.showModal();
      form.elements.name.focus();
    });
    dialog.querySelector(".modal-close").addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => openButton.focus());
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const b = dialog.getBoundingClientRect();
      if (event.clientX < b.left || event.clientX > b.right || event.clientY < b.top || event.clientY > b.bottom) dialog.close();
    });
    budgetNote.querySelector("a").addEventListener("click", () => dialog.close());
    form.elements.budget.addEventListener("change", () => {
      budgetNote.hidden = form.elements.budget.value !== "Under $3,000";
    });

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      error.replaceChildren();
      submit.disabled = true;
      submit.textContent = "Sending...";
      try {
        await sendProjectInquiry(data);
        track("projects_inquiry_submit", { project_type: data.project_type, budget: data.budget });
        content.hidden = true;
        confirmation.hidden = false;
        confirmation.focus();
        form.reset();
        budgetNote.hidden = true;
      } catch (sendError) {
        console.error("Project inquiry failed", sendError);
        const body = `Name: ${data.name}\nEmail: ${data.email}\nOrganization: ${data.organization}\nWebsite: ${data.website || "Not provided"}\nProject type: ${data.project_type}\nTimeline: ${data.timeline}\nBudget: ${data.budget}\n\nWhat I'm working on:\n${data.project_details}`;
        const mailto = `mailto:melissa@missyve.co?subject=${encodeURIComponent("Project inquiry from MissyVe")}&body=${encodeURIComponent(body)}`;
        error.append(
          document.createTextNode("We couldn't send your inquiry. "),
          Object.assign(document.createElement("a"), { href: mailto, textContent: "Email me directly instead." })
        );
      } finally {
        submit.disabled = false;
        submit.textContent = "Send inquiry";
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
