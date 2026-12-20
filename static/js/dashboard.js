const dashboardData = JSON.parse(document.getElementById('dashboard-data').textContent);

const nHigh = dashboardData.nHigh;
const nMedium = dashboardData.nMedium;
const nLow = dashboardData.nLow;
const nTotal  = nHigh + nMedium + nLow;
const CLR     = { high:'#dc2626', medium:'#d97706', low:'#16a34a' };

function pct(n) { return nTotal > 0 ? (n/nTotal*100).toFixed(1)+'%' : '0.0%'; }

// Summary card percentages
document.getElementById('highPct').textContent  = pct(nHigh);
document.getElementById('medPct').textContent   = pct(nMedium);
document.getElementById('lowPct').textContent   = pct(nLow);

// Donut legend
document.getElementById('leg-high').textContent   = nHigh   + ' (' + pct(nHigh)   + ')';
document.getElementById('leg-medium').textContent = nMedium + ' (' + pct(nMedium) + ')';
document.getElementById('leg-low').textContent    = nLow    + ' (' + pct(nLow)    + ')';

// ── Donut Chart ──
const donutData = nTotal === 0 ? [1,1,1] : [nHigh, nMedium, nLow];
const donutBg   = nTotal === 0 ? ['#e8edf4','#e8edf4','#e8edf4'] : [CLR.high, CLR.medium, CLR.low];

new Chart(document.getElementById('donutChart'), {
    type: 'doughnut',
    data: {
        labels: ['High Risk','Medium Risk','Low Risk'],
        datasets: [{ data: donutData, backgroundColor: donutBg, borderWidth:2, borderColor:'#fff', hoverOffset:5 }]
    },
    options: {
        responsive: false,
        maintainAspectRatio: false,
        cutout: '68%',
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    label: ctx => {
                        if (nTotal === 0) return ' No data';
                        const vals = [nHigh, nMedium, nLow];
                        const v = vals[ctx.dataIndex];
                        return ' ' + v + ' (' + pct(v) + ')';
                    }
                }
            }
        }
    }
});

// ── Collect rows ──
const rows = Array.from(document.querySelectorAll('.assessment-row'));

// ── Feature Importance ──
const features = dashboardData.features.sort((a,b) => b.val - a.val);

const fbWrap = document.getElementById('featureBars');
// Bars are scaled to the largest value, so the top feature fills the track.
// The % label still shows the real value.
const maxVal = Math.max(...features.map(f => f.val), 1);
// Colour by rank (1st = highest importance), not by feature name
const featColors = [
    '#dc2626', // 1st — red
    '#d97706', // 2nd — amber
    '#7c3aed', // 3rd — purple
    '#0284c7', // 4th — blue
    '#0891b2', // 5th — cyan
    '#16a34a', // 6th — green
    '#6b7280'  // 7th — grey
];
features.forEach((f, i) => {
    const barW = (f.val / maxVal * 100).toFixed(1);
    const col  = featColors[i] || '#2563eb';
    const pctBg = col;
    fbWrap.innerHTML += `
    <div class="feat-row">
        <div class="feat-header">
            <span class="feat-name">${f.name}</span>
            <span class="feat-pct" style="background:${pctBg};">${f.val}%</span>
        </div>
        <div class="feat-track">
            <div class="feat-fill" style="width:${barW}%;background:${col};"></div>
        </div>
    </div>`;
});

// ── Stress / Anxiety / Depression levels (share of all students) ──
const DASS = [
    { key: 'stress',     label: 'Stress' },
    { key: 'anxiety',    label: 'Anxiety' },
    { key: 'depression', label: 'Depression' }
];
const LEVELS = ['Normal', 'Moderate', 'Severe'];
const LEVEL_CLR = { Normal: '#16a34a', Moderate: '#d97706', Severe: '#dc2626' };
const dassCount = {};
DASS.forEach(d => { dassCount[d.key] = { Normal: 0, Moderate: 0, Severe: 0 }; });
rows.forEach(row => {
    DASS.forEach(d => {
        const v = row.dataset[d.key];
        if (dassCount[d.key][v] !== undefined) dassCount[d.key][v]++;
    });
});
function dassShare(key, level) {
    const total = LEVELS.reduce((n, l) => n + dassCount[key][l], 0);
    return total ? Math.round(dassCount[key][level] / total * 100) : 0;
}

// the % is written inside each bar segment (only when the segment is wide enough)
const dassLabels = {
    id: 'dassLabels',
    afterDatasetsDraw(chart) {
        const c = chart.ctx;
        chart.data.datasets.forEach((ds, di) => {
            chart.getDatasetMeta(di).data.forEach((bar, i) => {
                const w = Math.abs(bar.x - bar.base);
                if (!ds.data[i] || w < 26) return;
                c.save();
                c.font = '600 12px "Segoe UI", system-ui, sans-serif';
                c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
                c.fillText(ds.data[i] + '%', (bar.x + bar.base) / 2, bar.y);
                c.restore();
            });
        });
    }
};

new Chart(document.getElementById('stressBarChart'), {
    type: 'bar',
    data: {
        labels: DASS.map(d => d.label),
        datasets: LEVELS.map(level => ({
            label: level,
            data: DASS.map(d => dassShare(d.key, level)),
            counts: DASS.map(d => dassCount[d.key][level]),
            backgroundColor: LEVEL_CLR[level],
            borderColor: '#fff', borderWidth: { left: 2 },
            borderRadius: 3, barThickness: 26
        }))
    },
    options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { position: 'bottom', labels: { font: { size: 12 }, boxWidth: 10, padding: 12 } },
            tooltip: {
                callbacks: {
                    label: ctx => ' ' + ctx.dataset.label + ': ' + ctx.dataset.counts[ctx.dataIndex]
                        + ' students (' + ctx.parsed.x + '%)'
                }
            }
        },
        scales: {
            x: {
                stacked: true, min: 0, max: 100,
                grid: { color: '#f0f4f8' },
                ticks: { font: { size: 12 }, callback: v => v + '%' }
            },
            y: { stacked: true, grid: { display: false }, ticks: { font: { size: 13 }, color: '#1a2340' } }
        }
    },
    plugins: [dassLabels]
});

// one-line reading of the chart
(function () {
    const note = document.getElementById('dassNote');
    if (!rows.length) { note.textContent = 'No assessments yet.'; note.style.display = 'block'; return; }
    let top = DASS[0];
    DASS.forEach(d => { if (dassShare(d.key, 'Severe') > dassShare(top.key, 'Severe')) top = d; });
    const sev = dassShare(top.key, 'Severe');
    note.textContent = sev > 0
        ? top.label + ' has the highest share of severe cases (' + sev + '% of students).'
        : 'No student is at the Severe level for stress, anxiety or depression.';
})();

// ── Factor Table ──
const heatGroups = { High:[], Medium:[], Low:[] };
rows.forEach(row => {
    const r = row.dataset.risk;
    if (!heatGroups[r]) return;
    heatGroups[r].push({
        stress:     row.dataset.stress     || null,
        anxiety:    row.dataset.anxiety    || null,
        depression: row.dataset.depression || null,
        sleep:      row.dataset.sleep      || null,
        study:      row.dataset.study      || null,
        activity:   row.dataset.activity   || null
    });
});

function dominant(grp, key) {
    if (!grp.length) return null;
    const counts = {};
    grp.forEach(r => { const v = r[key]; if (v) counts[v] = (counts[v]||0)+1; });
    if (!Object.keys(counts).length) return null;
    const max = Math.max(...Object.values(counts));
    return Object.keys(counts).filter(k => counts[k]===max).join(' / ');
}

function pillClass(val, type) {
    if (!val) return 'pill-na';
    if (type === 'sev') {
        if (val === 'Normal')   return 'pill-normal';
        if (val === 'Moderate') return 'pill-moderate';
        if (val === 'Severe')   return 'pill-severe';
    }
    if (type === 'sleep' || type === 'study') {
        if (val === 'Short')  return 'pill-short';
        if (val === 'Normal') return 'pill-normal';
        if (val === 'Long')   return 'pill-long';
    }
    if (type === 'activity') {
        if (val === 'Low')    return 'pill-low';
        if (val === 'Medium') return 'pill-medium';
        if (val === 'High')   return 'pill-high-act';
    }
    return 'pill-na';
}

function pillCell(val, type) {
    if (!val) return `<td><span class="pill pill-na">—</span></td>`;
    return `<td><span class="pill ${pillClass(val, type)}">${val}</span></td>`;
}

const riskDefs = [
    { key:'High',   label:'High Risk',   dot: CLR.high   },
    { key:'Medium', label:'Medium Risk', dot: CLR.medium },
    { key:'Low',    label:'Low Risk',    dot: CLR.low    }
];

const factorBody = document.getElementById('factorBody');
const dash = '<span class="pill pill-na">—</span>';

riskDefs.forEach(rd => {
    const grp    = heatGroups[rd.key];
    const noData = grp.length === 0;
    const stress  = dominant(grp, 'stress');
    const anxiety = dominant(grp, 'anxiety');
    const depress = dominant(grp, 'depression');
    const sleep   = dominant(grp, 'sleep');
    const study   = dominant(grp, 'study');
    const act     = dominant(grp, 'activity');

    factorBody.innerHTML += `<tr>
        <td>
            <span class="risk-dot-sm" style="background:${rd.dot};"></span>${rd.label}
            ${noData ? '<span style="font-size:12px;color:#718096;font-weight:400;"> · No assessments</span>' : ''}
        </td>
        ${noData ? `<td>${dash}</td><td>${dash}</td><td>${dash}</td><td>${dash}</td><td>${dash}</td><td>${dash}</td>` :
            pillCell(stress,'sev') +
            pillCell(anxiety,'sev') +
            pillCell(depress,'sev') +
            pillCell(sleep,'sleep') +
            pillCell(study,'study') +
            pillCell(act,'activity')
        }
    </tr>`;
});

// ── Filter & Search ──
const PAGE_SIZE = 8;
let currentPage = 1;
let filteredRows = [...rows];

function renderTablePage() {
    const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
    currentPage = Math.min(Math.max(1, currentPage), pageCount);
    const start = (currentPage - 1) * PAGE_SIZE;
    rows.forEach(row => { row.hidden = true; });
    filteredRows.slice(start, start + PAGE_SIZE).forEach(row => { row.hidden = false; });
    document.getElementById('tableEmpty').hidden = filteredRows.length !== 0;
    document.getElementById('tableEmpty').cells[0].textContent = rows.length
        ? 'No assessments match your filters.' : 'No assessments have been submitted yet.';
    const end = Math.min(start + PAGE_SIZE, filteredRows.length);
    document.getElementById('tableSummary').textContent =
        `Showing ${filteredRows.length ? start + 1 : 0}–${end} of ${filteredRows.length} students`
        + (filteredRows.length !== rows.length ? ` (${rows.length} total)` : '');
    const nav = document.getElementById('tablePagination');
    nav.replaceChildren();
    function button(label, page, disabled, active = false) {
        const btn = document.createElement('button');
        btn.type = 'button'; btn.className = 'page-button'; btn.textContent = label;
        btn.disabled = disabled;
        btn.setAttribute('aria-label', /^\d+$/.test(label) ? `Page ${page}` : label + ' page');
        if (active) btn.setAttribute('aria-current', 'page');
        btn.addEventListener('click', () => {
            currentPage = page; renderTablePage();
            nav.querySelector('[aria-current="page"]').focus();
        });
        nav.appendChild(btn);
    }
    button('Previous', currentPage - 1, currentPage === 1);
    let last = 0;
    for (let page = 1; page <= pageCount; page++) {
        if (page !== 1 && page !== pageCount && Math.abs(page - currentPage) > 1) continue;
        if (last && page - last > 1) {
            const gap = document.createElement('span'); gap.className = 'page-gap';
            gap.textContent = '…'; gap.setAttribute('aria-hidden', 'true'); nav.appendChild(gap);
        }
        button(String(page), page, false, page === currentPage);
        last = page;
    }
    button('Next', currentPage + 1, currentPage === pageCount);
}
function filterTable() {
    const search = document.getElementById('searchInput').value.trim().toLowerCase();
    filteredRows = rows.filter(row =>
        (row.cells[1].textContent.toLowerCase().includes(search) || row.cells[2].textContent.toLowerCase().includes(search))
        );
    currentPage = 1;
    renderTablePage();
}
function resetFilters() {
    document.getElementById('searchInput').value = '';
    filterTable();
}
document.getElementById('searchInput').addEventListener('input', filterTable);
filterTable();

// Use the same restrained icon set for server-rendered and refreshed actions.
function decorateActions() {
    document.querySelectorAll('#groupList .rec-item').forEach(item => {
        if (item.querySelector('svg')) return;
        const title = item.querySelector('.rec-item-title').textContent.toLowerCase();
        const name = /sleep|rest/.test(title) ? 'moon' : /time|study|workload/.test(title) ? 'calendar'
            : /stress/.test(title) ? 'target' : 'users';
        item.insertAdjacentHTML('afterbegin', '<svg class="ui-icon" aria-hidden="true"><use href="#icon-' + name + '"></use></svg>');
    });
}
decorateActions();
const actionList = document.getElementById('groupList');
if (actionList) new MutationObserver(decorateActions).observe(actionList, { childList:true });

// ── Student plan modal (Gemini summary + recommendations) ──
const planModal = new bootstrap.Modal(document.getElementById('planModal'));
const planBody  = document.getElementById('planBody');
const planTitle = document.getElementById('planTitle');

function esc(t) {
    return String(t).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

const PM_STATUS = { ok: 'Normal', watch: 'Worth attention', high: 'Needs attention' };

function renderPlan(d) {
    const c = d.counsellor_advice || {}, s = d.student_advice || {};
    const ov = d.overview;
    const risk = d.risk || '';
    const priority = c.priority || '';
    const prioCls = priority ? 'pm-prio-' + priority.toLowerCase() : 'pm-prio-na';
    const riskCls = risk ? 'pm-risk-' + risk.toLowerCase() : 'pm-risk-na';

    planTitle.textContent = d.name || 'Student';
    document.getElementById('planSub').textContent =
        [d.student_id, d.date ? 'Assessed ' + d.date : ''].filter(Boolean).join('  |  ');

    // 1) Summary cards
    let html = '<div class="pm-stats">'
        + '<div class="pm-stat"><p class="pm-stat-label">Predicted risk (model)</p>'
        +   '<p class="pm-stat-value ' + riskCls + '">' + esc(risk || 'Not available') + '</p></div>'
        + '<div class="pm-stat ' + prioCls + '"><p class="pm-stat-label">Follow-up priority</p>'
        +   '<p class="pm-stat-value" style="color:var(--pc);">' + esc(priority || 'Not available') + '</p></div>'
        + '<div class="pm-stat"><p class="pm-stat-label">Factors to review</p>'
        +   '<p class="pm-stat-value">' + (ov ? ov.n_attention : '-') + ' <span class="pm-stat-unit">of ' + (ov ? ov.rows.length : "-") + '</span></p></div>'
        + '</div>';

    // 2) Follow-up (one compact strip)
    const hasSafety = (c.actions || []).some(a => a.factor === 'Safety check');
    if (c.followup) {
        html += '<div class="pm-follow ' + prioCls + '"><p class="pm-follow-label">Recommended next step</p>'
            + '<p class="pm-follow-text">' + esc(c.followup) + '</p>'
            + (hasSafety ? '<p class="pm-follow-sub">Follow the counselling centre\'s procedure for urgent wellbeing concerns.</p>' : '')
            + '</div>';
    }

    // 3) Answers (compact list; same status rules as the result page)
    html += '<div class="pm-sec"><p class="pm-h">Answers</p>';
    if (ov && ov.rows && ov.rows.length) {
        html += '<ul class="pm-answers">' + ov.rows.map(r =>
            '<li><span class="pm-a-name">' + esc(r.label) + '</span><span class="pm-a-val">' + esc(r.display) + '</span>'
            + '<span class="pm-status ' + esc(r.status) + '">' + esc(PM_STATUS[r.status] || r.status) + '</span></li>').join('') + '</ul>'
            + '<p class="pm-legend">Worth attention: moderate stress, anxiety or depression, short sleep, low activity, or long study hours. Needs attention: severe level.</p>';
    } else if (d.values && Object.keys(d.values).length) {
        html += '<ul class="pm-answers">' + Object.entries(d.values).map(([k, v]) =>
            '<li><span class="pm-a-name">' + esc(k) + '</span><span class="pm-a-val">' + esc(v) + '</span><span></span></li>').join('') + '</ul>';
    } else {
        html += '<div class="td-muted">No answers are available for this record.</div>';
    }
    html += '</div>';

    // 4) AI summary near the bottom (filled after the window opens)
    html += '<div class="pm-sec" id="aiSlot" style="display:none;"><p class="pm-h">AI summary <span class="pm-badge">AI-generated</span></p>'
        + '<div class="pm-ai"><div id="aiSlotBody" class="td-muted">Writing summary...</div></div></div>';

    // 5) What the student was told (collapsed): the saved Gemini advice, or the rule-based tips
    const sai = d.student_ai;
    if (sai && ((sai.bullets || []).length || sai.summary)) {
        html += '<div class="pm-sec"><details class="pm-details"><summary>Advice shown to the student <span class="pm-badge">AI-generated</span></summary><div class="pm-details-body">'
            + (sai.summary ? '<p class="pm-ai-lead">' + esc(sai.summary) + '</p>' : '')
            + ((sai.bullets || []).length ? '<ul class="pm-list student">' + sai.bullets.map(b => '<li>' + esc(b) + '</li>').join('') + '</ul>' : '')
            + '<p class="pm-note">This is the text the student saw on the result page. It was written by an AI model (Gemini).</p>'
            + '</div></details></div>';
    } else if ((s.tips || []).length) {
        html += '<div class="pm-sec"><details class="pm-details"><summary>Advice shown to the student <span class="pm-badge rule">Rule-based</span></summary><div class="pm-details-body"><ul class="pm-list student">'
            + s.tips.map(t => '<li><span class="pm-factor">' + esc(t.factor) + ':</span> ' + esc(t.text) + '</li>').join('')
            + '</ul></div></details></div>';
    }

    planBody.innerHTML = html;
    if (d.ai_enabled) loadAiSummary(d.id);
}

async function loadAiSummary(id) {
    const slot = document.getElementById('aiSlot');
    const body = document.getElementById('aiSlotBody');
    slot.style.display = 'block';
    try {
        const res = await fetch('/student/' + id + '/ai');
        const d = await res.json();
        const bullets = (d.bullets || []).filter(Boolean);
        if (!d.available || (!d.summary && !bullets.length)) { slot.style.display = 'none'; return; }
        const li = b => '<li>' + esc(b) + '</li>';
        const first = bullets.slice(0, 3), rest = bullets.slice(3);
        body.className = '';
        body.innerHTML = (d.summary ? '<p class="pm-ai-lead">' + esc(d.summary) + '</p>' : '')
            + (first.length ? '<ul class="pm-list ai">' + first.map(li).join('') + '</ul>' : '')
            + (rest.length ? '<details class="pm-more"><summary><span class="pm-show">Show ' + rest.length + ' more suggestion' + (rest.length > 1 ? 's' : '') + '</span><span class="pm-less">Show fewer</span></summary>'
                + '<ul class="pm-list ai">' + rest.map(li).join('') + '</ul></details>' : '');
    } catch (err) {
        slot.style.display = 'none';
    }
}

async function openPlan(id) {
    planTitle.textContent = 'Student plan';
    document.getElementById('planSub').textContent = '';
    planBody.innerHTML = '<div class="td-muted">Loading plan...</div>';
    planModal.show();
    try {
        const res = await fetch('/student/' + id + '/plan');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const plan = await res.json(); plan.id = id; renderPlan(plan);
    } catch (err) {
        planBody.innerHTML = '<div style="color:#dc2626;">Could not load the plan. ' + esc(err.message) + '</div>';
    }
}

// ── Group actions written by Gemini (totals only; rule-based text stays as the backup) ──
(function () {
    const list = document.getElementById('groupList');
    if (!list || list.dataset.ai !== '1') return;
    const badge = document.getElementById('groupBadge');
    const fallback = list.innerHTML;
    list.innerHTML = '<div class="td-muted">Writing suggestions...</div>';
    function showBadge(text, rule) { badge.textContent = text; badge.className = 'rec-badge' + (rule ? ' rule' : ''); badge.hidden = false; }
    fetch('/cohort/ai-actions').then(r => r.json()).then(d => {
        if (d && d.available && d.actions && d.actions.length) {
            list.innerHTML = d.actions.map(a =>
                '<div class="rec-item"><div class="rec-item-title">' + esc(a.title) + '</div>'
                + '<div class="rec-item-text">' + esc(a.text) + '</div>'
                + '<div class="rec-item-reach">' + esc(a.reach) + '</div></div>').join('');
            showBadge('AI-generated', false);
        } else { throw new Error('unavailable'); }
    }).catch(() => {
        list.innerHTML = fallback;
        showBadge('Rule-based (AI unavailable)', true);
    });
})();

// ── Follow up first: Done / Undo ──
(function () {
    const box = document.getElementById('followUp');
    if (!box) return;
    const pending = document.getElementById('fuPending');
    const checked = document.getElementById('fuChecked');
    const checkedWrap = document.getElementById('fuCheckedWrap');
    const empty = document.getElementById('fuEmpty');
    const err = document.getElementById('fuError');
    const total = parseInt(box.dataset.total, 10) || 0;
    const visible = parseInt(box.dataset.visible, 10) || 5;
    let nChecked = parseInt(box.dataset.checked, 10) || 0;

    function refresh() {
        const rows = Array.from(pending.querySelectorAll('.prio-row'));
        rows.forEach((r, i) => { r.hidden = i >= visible; });
        empty.hidden = !(rows.length === 0 && total > 0);
        checkedWrap.hidden = checked.children.length === 0;
        document.getElementById('fuCount').textContent = nChecked + ' of ' + total + ' checked';
    }
    function place(row, done) {
        if (done) {
            row.classList.add('is-done');
            checked.insertBefore(row, checked.firstChild);
        } else {
            row.classList.remove('is-done');
            const sev = parseInt(row.dataset.sev, 10) || 0;
            const before = Array.from(pending.children).find(r => (parseInt(r.dataset.sev, 10) || 0) < sev);
            pending.insertBefore(row, before || null);
        }
    }
    async function setDone(btn, done) {
        const row = btn.closest('.prio-row');
        err.hidden = true;
        btn.disabled = true;
        try {
            const res = await fetch('/student/' + btn.dataset.id + '/reviewed', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ done: done })
            });
            const d = await res.json();
            if (!res.ok || !d.ok) throw new Error('failed');
            row.querySelector('.fu-date').textContent = d.checked_on || '';
            nChecked += done ? 1 : -1;
            place(row, done);
            refresh();
        } catch (e) {
            err.textContent = 'Could not save. Please check the connection and try again.';
            err.hidden = false;
        }
        btn.disabled = false;
    }
    box.addEventListener('click', e => {
        const done = e.target.closest('.btn-done');
        const undo = e.target.closest('.btn-undo');
        if (done) setDone(done, true);
        else if (undo) setDone(undo, false);
    });
    refresh();
})();

document.querySelectorAll('button.btn-plan').forEach(btn => {
    btn.addEventListener('click', () => openPlan(btn.dataset.id));
});
