
// ───────── Tabs ─────────
const tabs = {
    login:    { tab: document.getElementById('tabLogin'),    panel: document.getElementById('panelLogin'),
                title: 'Welcome back', sub: 'Sign in to review assessments and support your students.', url: '/login' },
    register: { tab: document.getElementById('tabRegister'), panel: document.getElementById('panelRegister'),
                title: 'Create Account',    sub: 'Create your counsellor account to get started.',     url: '/register' }
};
const pill = document.getElementById('tabPill');
function movePill() {
    const sel = document.querySelector('.tab[aria-selected="true"]');
    pill.style.width = sel.offsetWidth + 'px';
    pill.style.transform = 'translateX(' + (sel.offsetLeft - 4) + 'px)';
}
function showTab(name) {
    Object.entries(tabs).forEach(([key, t]) => {
        const on = key === name;
        t.tab.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tab.tabIndex = on ? 0 : -1;
        t.panel.hidden = !on;
    });
    document.getElementById('pageTitle').textContent = tabs[name].title;
    document.getElementById('pageSub').textContent = tabs[name].sub;
    try { history.replaceState(null, '', tabs[name].url); } catch (e) {}
    movePill();
}
tabs.login.tab.addEventListener('click', () => showTab('login'));
tabs.register.tab.addEventListener('click', () => showTab('register'));
[tabs.login.tab, tabs.register.tab].forEach(t => t.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        const next = t === tabs.login.tab ? 'register' : 'login';
        showTab(next); tabs[next].tab.focus();
    }
}));
window.addEventListener('resize', movePill);
window.addEventListener('load', movePill);
movePill();

// ───────── Show / hide password ─────────
document.querySelectorAll('.toggle-pw').forEach(btn => {
    btn.addEventListener('click', () => {
        const input = document.getElementById(btn.dataset.target);
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.innerHTML = '<svg class="ico"><use href="#' + (show ? 'i-eye-off' : 'i-eye') + '"/></svg>';
        btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
});

// ───────── Password strength and match ─────────
const pw = document.getElementById('reg_password');
const confirmInput = document.getElementById('reg_confirm');
const strength = document.getElementById('strength');
const strengthText = document.getElementById('strengthText');
const matchText = document.getElementById('matchText');
const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const DEFAULT_HINT = 'Use 8 or more characters. Mix letters, numbers and symbols.';

function scorePassword(v) {
    if (!v) return 0;
    let s = 0;
    if (v.length >= 8) s++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) s++;
    if (/\d/.test(v)) s++;
    if (/[^A-Za-z0-9]/.test(v) || v.length >= 14) s++;
    return Math.max(s, 1);
}
function checkMatch() {
    if (!confirmInput.value) { matchText.textContent = ''; matchText.className = 'field-hint'; confirmInput.classList.remove('is-bad'); return true; }
    const ok = pw.value === confirmInput.value;
    matchText.textContent = ok ? 'Passwords match.' : 'Passwords do not match.';
    matchText.className = 'field-hint' + (ok ? '' : ' bad');
    confirmInput.classList.toggle('is-bad', !ok);
    return ok;
}
pw.addEventListener('input', () => {
    const lvl = scorePassword(pw.value);
    strength.dataset.level = pw.value ? lvl : 0;
    strengthText.textContent = !pw.value ? DEFAULT_HINT
        : pw.value.length < 8 ? 'Too short: use at least 8 characters.' : 'Strength: ' + LABELS[lvl];
    checkMatch();
});
confirmInput.addEventListener('input', checkMatch);
document.getElementById('registerForm').addEventListener('submit', e => {
    if (!e.target.checkValidity() || !checkMatch()) {
        e.preventDefault();
        e.target.reportValidity();
        if (!checkMatch()) confirmInput.focus();
    }
});

// ───────── Falling petals and leaves ─────────


// Show progress only after the existing validation accepts the form.
document.querySelectorAll('.panel form').forEach(form => {
    form.addEventListener('submit', event => {
        if (event.defaultPrevented || !form.checkValidity()) return;
        const button = form.querySelector('[type="submit"]');
        button.disabled = true;
        form.setAttribute('aria-busy', 'true');
        document.getElementById('authStatus').textContent =
            form.id === 'loginForm' ? 'Signing you in…' : 'Creating your account…';
    });
});
window.addEventListener('pageshow', () => {
    document.querySelectorAll('.panel form').forEach(form => {
        form.removeAttribute('aria-busy');
        form.querySelector('[type="submit"]').disabled = false;
    });
    document.getElementById('authStatus').textContent = '';
});
