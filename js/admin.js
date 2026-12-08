(() => {
  'use strict';

  const loginView = document.getElementById('admin-login-view');
  const shellView = document.getElementById('admin-shell-view');
  const loginForm = document.getElementById('admin-login-form');
  const loginError = document.getElementById('login-error');
  const toastEl = document.getElementById('admin-toast');
  const panelHeading = document.getElementById('panel-heading');

  let csrfToken = '';
  let state = null;

  function showToast(message, isError = false) {
    toastEl.textContent = message;
    toastEl.classList.toggle('is-error', isError);
    toastEl.hidden = false;
    setTimeout(() => {
      toastEl.hidden = true;
    }, 3500);
  }

  async function parseJsonResponse(res) {
    const text = await res.text();
    let data;
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      if (res.status === 404) {
        throw new Error(
          'Admin API endpoint was not found. Make sure the Node.js BFF server or Vercel API function is deployed with SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY configured.'
        );
      }
      throw new Error(`Unexpected response from server (${res.status}).`);
    }
    if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
    return data;
  }

  async function apiGet(url) {
    const res = await fetch(url, { credentials: 'same-origin' });
    return parseJsonResponse(res);
  }

  async function apiPost(url, payload) {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify(payload),
    });
    return parseJsonResponse(res);
  }

  /* ========================================================================
     Tab Switching & Responsive Mobile Drawer
     ======================================================================== */
  const sideTabs = Array.from(document.querySelectorAll('.side-tab'));
  const panels = Array.from(document.querySelectorAll('.tab-panel'));
  const adminSidebar = document.getElementById('admin-sidebar');
  const sidebarBackdrop = document.getElementById('sidebar-backdrop');
  const btnAdminMenu = document.getElementById('btn-admin-menu');
  const btnSidebarClose = document.getElementById('btn-sidebar-close');

  function setDrawerOpen(open) {
    if (!adminSidebar || !sidebarBackdrop || !btnAdminMenu) return;
    adminSidebar.classList.toggle('is-open', open);
    sidebarBackdrop.classList.toggle('is-open', open);
    sidebarBackdrop.hidden = !open;
    btnAdminMenu.setAttribute('aria-expanded', String(open));
  }

  if (btnAdminMenu) btnAdminMenu.addEventListener('click', () => setDrawerOpen(true));
  if (btnSidebarClose) btnSidebarClose.addEventListener('click', () => setDrawerOpen(false));
  if (sidebarBackdrop) sidebarBackdrop.addEventListener('click', () => setDrawerOpen(false));
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape') setDrawerOpen(false);
  });

  sideTabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      sideTabs.forEach((b) => b.classList.toggle('active', b === btn));
      panels.forEach((p) => {
        p.hidden = p.id !== `tab-${target}`;
      });
      panelHeading.textContent = btn.textContent;
      setDrawerOpen(false);
    });
  });

  /* ========================================================================
     Render Overview
     ======================================================================== */
  function renderOverview() {
    const kpiGrid = document.getElementById('kpi-grid');
    kpiGrid.replaceChildren();

    const entries = state.entries || [];
    const pendingInv = entries.filter((e) => e.invoice_status === 'not_sent' || e.invoice_status === 'sent').length;
    const waitlistCount = entries.filter((e) => e.entry_status === 'waitlist').length;
    const pendingMedia = (state.media || []).filter((m) => m.status === 'pending').length;
    const unreadMsgs = (state.messages || []).filter((m) => m.status === 'unread').length;

    const kpis = [
      ['2027 Driver Entries', entries.length],
      ['Waitlisted Drivers', waitlistCount],
      ['Pending Invoices', pendingInv],
      ['Media Pass Queue', pendingMedia],
      ['Unread Messages', unreadMsgs],
    ];

    for (const [label, val] of kpis) {
      const card = document.createElement('div');
      card.className = 'kpi-card';
      const span = document.createElement('span');
      span.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = String(val);
      card.append(span, strong);
      kpiGrid.appendChild(card);
    }

    const capWrap = document.getElementById('grid-capacity-bars');
    capWrap.replaceChildren();
    for (const s of state.series || []) {
      const activeEntries = entries.filter(
        (e) => e.series_slug === s.slug && e.entry_status !== 'cancelled'
      ).length;
      const totalCap = (Number(s.grid_limit) || 36) * 3;
      const pct = Math.min(100, Math.round((activeEntries / totalCap) * 100));

      const row = document.createElement('div');
      row.className = 'cap-row';
      const meta = document.createElement('div');
      meta.className = 'cap-meta';
      const left = document.createElement('span');
      left.textContent = s.kicker_text;
      const right = document.createElement('span');
      right.textContent = `${activeEntries} / ${totalCap} slots`;
      meta.append(left, right);

      const track = document.createElement('div');
      track.className = 'cap-track';
      const fill = document.createElement('div');
      fill.className = 'cap-fill';
      fill.style.width = `${pct}%`;
      track.appendChild(fill);

      row.append(meta, track);
      capWrap.appendChild(row);
    }

    const auditWrap = document.getElementById('audit-log-list');
    auditWrap.replaceChildren();
    for (const log of (state.logs || []).slice(0, 10)) {
      const div = document.createElement('div');
      div.className = 'audit-row';
      const strong = document.createElement('strong');
      strong.textContent = `${log.action} • ${log.target_table} `;
      const span = document.createElement('span');
      span.textContent = `— ${log.summary || ''} (${log.admin_email})`;
      div.append(strong, span);
      auditWrap.appendChild(div);
    }
  }

  /* ========================================================================
     Render & Manage Driver Entries
     ======================================================================== */
  function badgeClassForStatus(status) {
    if (status === 'confirmed' || status === 'paid_full' || status === 'approved' || status === 'resolved') return 'badge badge-ok';
    if (status === 'waitlist' || status === 'sent' || status === 'deposit_paid' || status === 'in_progress' || status === 'proof_submitted') return 'badge badge-warn';
    if (status === 'cancelled' || status === 'declined' || status === 'rejected') return 'badge badge-bad';
    return 'badge badge-info';
  }

  function renderEntries() {
    const q = (document.getElementById('filter-entries-q').value || '').trim().toLowerCase();
    const seriesFilter = document.getElementById('filter-entries-series').value;
    const statusFilter = document.getElementById('filter-entries-status').value;
    const tbody = document.getElementById('entries-tbody');
    tbody.replaceChildren();

    const filtered = (state.entries || []).filter((e) => {
      if (seriesFilter !== 'all' && e.series_slug !== seriesFilter) return false;
      if (statusFilter !== 'all' && e.entry_status !== statusFilter) return false;
      if (q) {
        const hay = `${e.reference_code} ${e.first_name} ${e.last_name} ${e.driver_email} ${e.competitor_name} ${e.crypto_network || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    for (const e of filtered) {
      const tr = document.createElement('tr');

      const tdRef = document.createElement('td');
      const strongRef = document.createElement('strong');
      strongRef.textContent = e.reference_code;
      tdRef.appendChild(strongRef);

      const tdDriver = document.createElement('td');
      tdDriver.textContent = `${e.first_name} ${e.last_name} (${e.driver_country})`;

      const tdSeries = document.createElement('td');
      tdSeries.textContent = `${e.series_slug.toUpperCase()} • ${e.class_name}`;

      const tdPay = document.createElement('td');
      tdPay.textContent = e.crypto_network
        ? `${e.total_amount} ${e.currency} (Crypto • ${e.crypto_network})`
        : `${e.total_amount} ${e.currency} (${e.payment_method})`;

      const tdStatus = document.createElement('td');
      const stBadge = document.createElement('span');
      stBadge.className = badgeClassForStatus(e.entry_status);
      stBadge.textContent = e.entry_status;
      tdStatus.appendChild(stBadge);

      const tdInv = document.createElement('td');
      const invBadge = document.createElement('span');
      const verifyText = e.payment_verification_status || e.invoice_status;
      invBadge.className = badgeClassForStatus(verifyText);
      invBadge.textContent = verifyText;
      tdInv.appendChild(invBadge);

      const tdAct = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-outline';
      btn.textContent = e.payment_verification_status === 'proof_submitted' ? 'Review Proof' : 'Manage';
      btn.addEventListener('click', () => openEntryDetail(e));
      tdAct.appendChild(btn);

      tr.append(tdRef, tdDriver, tdSeries, tdPay, tdStatus, tdInv, tdAct);
      tbody.appendChild(tr);
    }
  }

  function makeDetailBox(title, lines) {
    const box = document.createElement('div');
    box.className = 'detail-box';
    const strong = document.createElement('strong');
    strong.textContent = title;
    box.appendChild(strong);
    for (const line of lines) {
      const p = document.createElement('p');
      p.textContent = line;
      box.appendChild(p);
    }
    return box;
  }

  function renderPaymentReviewSection(entry) {
    const reviewBox = document.getElementById('entry-payment-review');
    const summaryEl = document.getElementById('entry-payment-summary');
    const proofImg = document.getElementById('entry-proof-img');
    const proofEmpty = document.getElementById('entry-proof-empty');
    const decisionNote = document.getElementById('edit-decision-note');
    const decisionStatus = document.getElementById('entry-decision-status');

    if (!reviewBox) return;
    reviewBox.hidden = false;

    const methodText = entry.crypto_network
      ? `Crypto (${entry.crypto_network}) • Wallet: ${entry.crypto_wallet || 'N/A'}`
      : entry.payment_method;
    const txPart = entry.crypto_tx_hash ? ` | TXID: ${entry.crypto_tx_hash}` : '';
    summaryEl.textContent = `Amount: ${entry.total_amount} ${entry.currency} | Method: ${methodText}${txPart} | Verification: ${entry.payment_verification_status || 'awaiting_payment'}`;

    decisionNote.value = entry.client_notification_message || '';
    const emailTxt = entry.email_delivery_status ? ` | Email status: ${entry.email_delivery_status}` : '';
    decisionStatus.textContent = entry.reviewed_at
      ? `Last reviewed by ${entry.reviewed_by || 'admin'} (${entry.payment_verification_status})${emailTxt}`
      : 'Review payment proof below and click Approve or Reject to notify the driver on-site and by email.';

    if (entry.payment_proof_data && String(entry.payment_proof_data).startsWith('data:image/')) {
      proofImg.src = entry.payment_proof_data;
      proofImg.hidden = false;
      proofEmpty.hidden = true;
    } else {
      proofImg.removeAttribute('src');
      proofImg.hidden = true;
      proofEmpty.hidden = false;
      proofEmpty.textContent = 'No payment screenshot attached for this entry.';
    }
  }

  async function openEntryDetail(e) {
    const card = document.getElementById('entry-detail-card');
    document.getElementById('entry-detail-title').textContent = `Manage Entry — ${e.reference_code}`;
    const info = document.getElementById('entry-detail-info');
    info.replaceChildren(
      makeDetailBox('Driver', [
        `${e.first_name} ${e.last_name} (${e.gender})`,
        `DOB: ${e.dob} | Suit: ${e.suit_size}`,
        `License: ${e.license_type} ${e.license_number || ''} (${e.license_country})`,
        `${e.driver_city}, ${e.driver_country} • ${e.driver_phone} • ${e.driver_email}`,
      ]),
      makeDetailBox('Competitor / Guardian', [
        `Name: ${e.competitor_name}`,
        `Rep: ${e.competitor_rep}`,
        `License: ${e.competitor_license || 'N/A'}`,
        `${e.competitor_city}, ${e.competitor_country} • ${e.competitor_phone} • ${e.competitor_email}`,
      ]),
      makeDetailBox('Billing & Consents', [
        `Bill To: ${e.billing_name}`,
        `${e.billing_address}, ${e.billing_zip} ${e.billing_city}, ${e.billing_country}`,
        `Payment: ${e.crypto_network || e.payment_method} | Amount: ${e.total_amount} ${e.currency}`,
        `Reg Consent: ${e.consent_regulations ? 'Yes' : 'No'} | Privacy: ${e.consent_privacy ? 'Yes' : 'No'}`,
      ])
    );

    document.getElementById('edit-entry-id').value = e.id;
    document.getElementById('edit-entry-status').value = e.entry_status;
    document.getElementById('edit-invoice-status').value = e.invoice_status;
    document.getElementById('edit-invoice-number').value = e.invoice_number || '';
    document.getElementById('edit-driver-code').value = e.driver_code || '';
    document.getElementById('edit-entry-notes').value = e.admin_notes || '';
    renderPaymentReviewSection(e);
    card.hidden = false;
    card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    try {
      const fullData = await apiGet(`/api/admin/entry?id=${encodeURIComponent(e.id)}`);
      if (fullData && fullData.entry) {
        renderPaymentReviewSection(fullData.entry);
      }
    } catch {
      // Keep base view if fetch fails
    }
  }

  async function submitEntryDecision(decision) {
    const id = document.getElementById('edit-entry-id').value;
    const reason = document.getElementById('edit-decision-note').value.trim();
    if (!id) return;
    try {
      const res = await apiPost('/api/admin/entries/decision', { id, decision, reason });
      const emailMsg = res.emailSent
        ? 'Confirmation email sent'
        : res.emailStatus === 'not_configured'
          ? 'On-site notification sent (add RESEND_API_KEY for email delivery)'
          : `On-site notification sent (email status: ${res.emailStatus})`;
      showToast(`${decision === 'approve' ? 'Approved' : 'Rejected'} — ${emailMsg}`);
      await loadOverview();
      const updated = (state.entries || []).find((x) => x.id === id);
      if (updated) await openEntryDetail(updated);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  document.getElementById('btn-approve-entry').addEventListener('click', () => submitEntryDecision('approve'));
  document.getElementById('btn-reject-entry').addEventListener('click', () => submitEntryDecision('reject'));

  document.getElementById('btn-close-entry-detail').addEventListener('click', () => {
    document.getElementById('entry-detail-card').hidden = true;
  });

  document.getElementById('entry-update-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/entries/update', {
        id: document.getElementById('edit-entry-id').value,
        entry_status: document.getElementById('edit-entry-status').value,
        invoice_status: document.getElementById('edit-invoice-status').value,
        invoice_number: document.getElementById('edit-invoice-number').value,
        driver_code: document.getElementById('edit-driver-code').value,
        admin_notes: document.getElementById('edit-entry-notes').value,
      });
      showToast('Driver entry updated');
      await loadOverview();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  ['filter-entries-q', 'filter-entries-series', 'filter-entries-status'].forEach((id) => {
    document.getElementById(id).addEventListener('input', renderEntries);
    document.getElementById(id).addEventListener('change', renderEntries);
  });

  document.getElementById('btn-export-entries').addEventListener('click', () => {
    const cols = ['reference_code', 'series_slug', 'class_name', 'first_name', 'last_name', 'driver_email', 'driver_country', 'suit_size', 'payment_method', 'total_amount', 'currency', 'entry_status', 'invoice_status'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [cols.join(',')].concat(
      (state.entries || []).map((e) => cols.map((c) => esc(e[c])).join(','))
    );
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'cotfa-2027-driver-entries.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  });

  /* ========================================================================
     Render Media Passes & Contact Inbox
     ======================================================================== */
  function renderMedia() {
    const tbody = document.getElementById('media-tbody');
    tbody.replaceChildren();
    for (const m of state.media || []) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td'); td1.textContent = m.reference_code;
      const td2 = document.createElement('td'); td2.textContent = `${m.full_name} — ${m.outlet} (${m.email})`;
      const td3 = document.createElement('td'); td3.textContent = m.role;
      const td4 = document.createElement('td'); td4.textContent = m.series_code.toUpperCase();

      const tdTabard = document.createElement('td');
      const inpTabard = document.createElement('input');
      inpTabard.type = 'text';
      inpTabard.maxLength = 20;
      inpTabard.value = m.tabard_number || '';
      inpTabard.placeholder = 'Tabard #';
      tdTabard.appendChild(inpTabard);

      const tdStatus = document.createElement('td');
      const sel = document.createElement('select');
      for (const optVal of ['pending', 'approved', 'declined']) {
        const o = document.createElement('option');
        o.value = optVal;
        o.textContent = optVal;
        sel.appendChild(o);
      }
      sel.value = m.status;
      tdStatus.appendChild(sel);

      const tdAct = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-primary';
      btn.textContent = 'Save';
      btn.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/media/update', {
            id: m.id,
            status: sel.value,
            tabard_number: inpTabard.value,
          });
          showToast('Media pass updated');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      tdAct.appendChild(btn);

      tr.append(td1, td2, td3, td4, tdTabard, tdStatus, tdAct);
      tbody.appendChild(tr);
    }
  }

  function renderContact() {
    const tbody = document.getElementById('contact-tbody');
    tbody.replaceChildren();
    for (const msg of state.messages || []) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td'); td1.textContent = `${msg.sender_name} (${msg.sender_email})`;
      const td2 = document.createElement('td'); td2.textContent = msg.topic;
      const td3 = document.createElement('td'); td3.textContent = msg.message_body;

      const td4 = document.createElement('td');
      const sel = document.createElement('select');
      for (const st of ['unread', 'in_progress', 'resolved']) {
        const o = document.createElement('option');
        o.value = st;
        o.textContent = st;
        sel.appendChild(o);
      }
      sel.value = msg.status;
      td4.appendChild(sel);

      const td5 = document.createElement('td');
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.maxLength = 300;
      inp.value = msg.admin_notes || '';
      inp.placeholder = 'Resolution note';
      td5.appendChild(inp);

      const td6 = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-primary';
      btn.textContent = 'Save';
      btn.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/contact/update', {
            id: msg.id,
            status: sel.value,
            admin_notes: inp.value,
          });
          showToast('Message updated');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      td6.appendChild(btn);

      tr.append(td1, td2, td3, td4, td5, td6);
      tbody.appendChild(tr);
    }
  }

  /* ========================================================================
     Render Series & Top Bars
     ======================================================================== */
  function renderSeries() {
    const wrap = document.getElementById('series-cards-wrap');
    wrap.replaceChildren();
    for (const s of state.series || []) {
      const card = document.createElement('div');
      card.className = 'card';
      const h3 = document.createElement('h3');
      h3.textContent = `${s.title} (${s.slug})`;
      card.appendChild(h3);

      const grid = document.createElement('div');
      grid.className = 'inline-form';

      const makeInp = (labelText, val, type = 'text') => {
        const f = document.createElement('div');
        f.className = 'field';
        const l = document.createElement('label');
        l.textContent = labelText;
        const i = document.createElement('input');
        i.type = type;
        i.value = val ?? '';
        f.append(l, i);
        return { f, i };
      };

      const badge = makeInp('Badge Text (e.g. NOW OPEN!)', s.badge_text);
      const kicker = makeInp('Kicker / Dates', s.kicker_text);
      const subtitle = makeInp('Subtitle / Circuit', s.subtitle_text);
      const deposit = makeInp(`Deposit (${s.currency})`, s.deposit_amount, 'number');
      const limit = makeInp('Grid Limit per Class', s.grid_limit, 'number');
      const warnClass = makeInp('Force Waitlist Class (optional)', s.capacity_warning_class || '');

      const fChk = document.createElement('div');
      fChk.className = 'field';
      const chkLabel = document.createElement('label');
      const chkTop = document.createElement('input');
      chkTop.type = 'checkbox';
      chkTop.checked = Boolean(s.show_in_top_bar);
      chkLabel.append(chkTop, ' Show in Top NOW OPEN! Bars');
      const actLabel = document.createElement('label');
      const chkActive = document.createElement('input');
      chkActive.type = 'checkbox';
      chkActive.checked = Boolean(s.is_active);
      actLabel.append(chkActive, ' Championship Active');
      fChk.append(chkLabel, actLabel);

      const noticeField = document.createElement('div');
      noticeField.className = 'field full';
      const nl = document.createElement('label');
      nl.textContent = 'Registration Rules Banner Text';
      const nta = document.createElement('textarea');
      nta.rows = 2;
      nta.value = s.notice_text || '';
      noticeField.append(nl, nta);

      grid.append(badge.f, kicker.f, subtitle.f, deposit.f, limit.f, warnClass.f, fChk, noticeField);

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'btn-primary';
      saveBtn.textContent = 'Save Series Configuration';
      saveBtn.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/series/update', {
            id: s.id,
            badge_text: badge.i.value,
            kicker_text: kicker.i.value,
            subtitle_text: subtitle.i.value,
            deposit_amount: Number(deposit.i.value),
            grid_limit: Number(limit.i.value),
            capacity_warning_class: warnClass.i.value,
            show_in_top_bar: chkTop.checked,
            is_active: chkActive.checked,
            notice_text: nta.value,
          });
          showToast('Series updated');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });

      card.append(grid, saveBtn);
      wrap.appendChild(card);
    }
  }

  /* ========================================================================
     Render Results, News, FAQ, Videos & Settings
     ======================================================================== */
  function renderResults() {
    const tbody = document.getElementById('results-admin-tbody');
    tbody.replaceChildren();
    for (const r of state.results || []) {
      const tr = document.createElement('tr');
      const td1 = document.createElement('td'); td1.textContent = r.class_label;
      const td2 = document.createElement('td'); td2.textContent = `P${r.position}`;
      const td3 = document.createElement('td'); td3.textContent = r.driver_name;
      const td4 = document.createElement('td'); td4.textContent = `${r.saturday_result} / ${r.sunday_result}`;
      const td5 = document.createElement('td');
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn-danger';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/results/delete', { id: r.id });
          showToast('Result removed');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      td5.appendChild(delBtn);
      tr.append(td1, td2, td3, td4, td5);
      tbody.appendChild(tr);
    }
  }

  function renderNews() {
    const wrap = document.getElementById('news-admin-list');
    wrap.replaceChildren();
    for (const n of state.news || []) {
      const item = document.createElement('div');
      item.className = 'sub-card';
      const left = document.createElement('div');
      const st = document.createElement('strong');
      st.textContent = n.title;
      const p = document.createElement('p');
      p.className = 'muted-note';
      p.textContent = `${n.category} • ${n.published_date}`;
      left.append(st, p);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-danger';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/news/delete', { id: n.id });
          showToast('Article deleted');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      item.append(left, del);
      wrap.appendChild(item);
    }
  }

  function renderFaqs() {
    const wrap = document.getElementById('faq-admin-list');
    wrap.replaceChildren();
    for (const f of state.faqs || []) {
      const item = document.createElement('div');
      item.className = 'sub-card';
      const left = document.createElement('div');
      const st = document.createElement('strong');
      st.textContent = f.question;
      const p = document.createElement('p');
      p.className = 'muted-note';
      p.textContent = f.intro_text || `${(f.bullets || []).length} structured bullet points`;
      left.append(st, p);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-danger';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/faq/delete', { id: f.id });
          showToast('FAQ deleted');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      item.append(left, del);
      wrap.appendChild(item);
    }
  }

  function renderHighlights() {
    const wrap = document.getElementById('video-admin-list');
    wrap.replaceChildren();
    for (const v of state.videos || []) {
      const item = document.createElement('div');
      item.className = 'sub-card';
      const left = document.createElement('div');
      const st = document.createElement('strong');
      st.textContent = `${v.class_tag} — ${v.title}`;
      const p = document.createElement('p');
      p.className = 'muted-note';
      p.textContent = `YouTube ID: ${v.youtube_id}`;
      left.append(st, p);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'btn-danger';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        try {
          await apiPost('/api/admin/videos/delete', { id: v.id });
          showToast('Video removed');
          await loadOverview();
        } catch (err) {
          showToast(err.message, true);
        }
      });
      item.append(left, del);
      wrap.appendChild(item);
    }
    const allGallery = state.gallery || [];
    const pubCount = allGallery.filter((g) => g.is_published !== false).length;
    document.getElementById('gallery-admin-summary').textContent =
      `Al Forsan 2024 Album: ${pubCount} published / ${allGallery.length} total photos in Supabase.`;

    const galGrid = document.getElementById('gallery-admin-grid');
    if (galGrid) {
      galGrid.replaceChildren();
      for (const g of allGallery) {
        const isPub = g.is_published !== false;
        const tile = document.createElement('div');
        tile.className = isPub ? 'gallery-admin-tile' : 'gallery-admin-tile is-hidden-photo';

        const img = document.createElement('img');
        img.src = g.thumb_path || g.full_path;
        img.alt = g.title || 'Gallery photo';
        img.loading = 'lazy';

        const meta = document.createElement('div');
        meta.className = 'gallery-admin-meta';
        meta.textContent = `${g.category === 'podium' ? 'Podium' : 'Action'} • ${g.title}`;

        const foot = document.createElement('div');
        foot.className = 'gallery-admin-foot';

        const st = document.createElement('span');
        st.className = isPub ? 'badge badge-ok' : 'badge badge-warn';
        st.textContent = isPub ? 'Public' : 'Hidden';

        const togBtn = document.createElement('button');
        togBtn.type = 'button';
        togBtn.className = isPub ? 'btn-outline' : 'btn-primary';
        togBtn.textContent = isPub ? 'Hide' : 'Show';
        togBtn.addEventListener('click', async () => {
          try {
            await apiPost('/api/admin/gallery/toggle', {
              id: g.id,
              is_published: !isPub,
            });
            showToast(!isPub ? 'Photo published to gallery' : 'Photo hidden from gallery');
            await loadOverview();
          } catch (err) {
            showToast(err.message, true);
          }
        });

        foot.append(st, togBtn);
        tile.append(img, meta, foot);
        galGrid.appendChild(tile);
      }
    }
  }

  function renderSettings() {
    const map = {};
    for (const s of state.settings || []) {
      map[s.setting_key] = s.setting_value;
    }
    document.getElementById('set-utility').value = map.utility_banner_text || '';
    document.getElementById('set-timing-status').value = map.live_timing_status || '';
    document.getElementById('set-timing-msg').value = map.live_timing_message || '';
    document.getElementById('set-phone').value = map.contact_phone || '';
    document.getElementById('set-email').value = map.contact_email || '';
    document.getElementById('set-broadcast').value = map.broadcast_text || '';
  }

  /* ========================================================================
     Forms Wiring
     ======================================================================== */
  document.getElementById('result-add-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/results/save', {
        class_slug: document.getElementById('res-class').value,
        position: Number(document.getElementById('res-pos').value),
        driver_name: document.getElementById('res-driver').value,
        round_event: document.getElementById('res-round').value,
        saturday_result: document.getElementById('res-sat').value,
        sunday_result: document.getElementById('res-sun').value,
      });
      ev.target.reset();
      showToast('Result added');
      await loadOverview();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('news-add-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/news/save', {
        title: document.getElementById('news-title').value,
        category: document.getElementById('news-cat').value,
        published_date: document.getElementById('news-date').value,
        image_path: document.getElementById('news-img').value,
        excerpt: document.getElementById('news-excerpt').value,
        full_body: document.getElementById('news-body').value,
      });
      ev.target.reset();
      showToast('Article published');
      await loadOverview();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('faq-add-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/faq/save', {
        question: document.getElementById('faq-q').value,
        intro_text: document.getElementById('faq-a').value,
      });
      ev.target.reset();
      showToast('FAQ added');
      await loadOverview();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('video-add-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/videos/save', {
        youtube_id: document.getElementById('vid-id').value.trim(),
        class_tag: document.getElementById('vid-class').value.trim(),
        title: document.getElementById('vid-title').value.trim(),
        summary: document.getElementById('vid-summary').value.trim(),
      });
      ev.target.reset();
      showToast('Video highlight added');
      await loadOverview();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('settings-save-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/settings/save', {
        utility_banner_text: document.getElementById('set-utility').value,
        live_timing_status: document.getElementById('set-timing-status').value,
        live_timing_message: document.getElementById('set-timing-msg').value,
        contact_phone: document.getElementById('set-phone').value,
        contact_email: document.getElementById('set-email').value,
        broadcast_text: document.getElementById('set-broadcast').value,
      });
      showToast('Global site settings saved');
      await loadOverview();
    } catch (err) {
      showToast(err.message, true);
    }
  });

  document.getElementById('password-change-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    try {
      await apiPost('/api/admin/password/change', {
        currentPassword: document.getElementById('pw-current').value,
        newPassword: document.getElementById('pw-new').value,
      });
      ev.target.reset();
      showToast('Password updated securely');
    } catch (err) {
      showToast(err.message, true);
    }
  });

  /* ========================================================================
     Auth Bootstrap & Login/Logout
     ======================================================================== */
  async function loadOverview() {
    state = await apiGet('/api/admin/overview');
    renderOverview();
    renderEntries();
    renderMedia();
    renderContact();
    renderSeries();
    renderResults();
    renderNews();
    renderFaqs();
    renderHighlights();
    renderSettings();
  }

  function enterDashboard(sessionData) {
    csrfToken = sessionData.csrfToken;
    document.getElementById('admin-user-name').textContent = sessionData.user.full_name;
    document.getElementById('admin-user-role').textContent = sessionData.user.role;
    loginView.hidden = true;
    shellView.hidden = false;
    loadOverview().catch((err) => showToast(err.message, true));
  }

  loginForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    loginError.hidden = true;
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: document.getElementById('login-email').value.trim(),
          password: document.getElementById('login-password').value,
        }),
      });
      const data = await parseJsonResponse(res);
      loginForm.reset();
      enterDashboard(data);
    } catch (err) {
      loginError.textContent = err.message;
      loginError.hidden = false;
    }
  });

  document.getElementById('btn-logout').addEventListener('click', async () => {
    try {
      await apiPost('/api/admin/logout', {});
    } finally {
      window.location.reload();
    }
  });

  apiGet('/api/admin/session')
    .then(enterDashboard)
    .catch(() => {
      loginView.hidden = false;
      shellView.hidden = true;
    });
})();

