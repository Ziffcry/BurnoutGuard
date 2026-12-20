
function showRuleCard() {
    const r = document.getElementById('ruleCard');
    if (r) r.style.display = '';
}
fetch('/result/ai-advice')
    .then(r => r.json())
    .then(d => {
        const card = document.getElementById('aiCard');
        if (!d.available) { card.style.display = 'none'; showRuleCard(); return; }
        document.getElementById('aiLoading').style.display = 'none';
        document.getElementById('aiSummary').textContent = d.summary || '';
        const list = document.getElementById('aiList');
        (d.bullets || []).forEach(t => {
            const li = document.createElement('li');
            li.innerHTML = '<span class="rec-dot"></span><div></div>';
            li.querySelector('div').textContent = t;
            list.appendChild(li);
        });
    })
    .catch(() => { document.getElementById('aiCard').style.display = 'none'; showRuleCard(); });
