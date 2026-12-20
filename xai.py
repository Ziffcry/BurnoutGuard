"""
xai.py
Rule-based recommendations for the Burnout Risk Prediction System.

Place this file in the project root, next to app.py.

What it does
------------
1. build_advice()             -> WHAT the student can do + WHAT the counsellor can do
                                 for ONE student (fixed rules, used as the backup when
                                 Gemini is not available).
2. cohort_recommendations()   -> WHAT the counsellor can do for MANY high-risk students.
3. flagged_factors()          -> which answers are in an at-risk range (also sent to Gemini).

The recommendation texts are fixed rules written for this project. They are
screening support, not medical advice. Review them with your supervisor and
the university counselling centre before real use.
"""

# ------------------------------------------------------------------
# Same order as the training columns (must match app.py input_data)
# ------------------------------------------------------------------
FEATURES = [
    'study_hours_per_day', 'stress_level',
    'anxiety_score', 'depression_score', 'sleep_hours', 'physical_activity',
]

FEATURE_LABELS = {
    'study_hours_per_day': 'Study hours',
    'stress_level':        'Stress level',
    'anxiety_score':       'Anxiety',
    'depression_score':    'Depression',
    'sleep_hours':         'Sleep hours',
    'physical_activity':   'Physical activity',
}

# Risk score = expected risk from the model's class probabilities (0 to 100)
RISK_WEIGHTS = {'Low': 0.0, 'Medium': 0.5, 'High': 1.0}

# Edit these lines to match your university / country.
SUPPORT_LINES = [
    "In an emergency, call 999.",
    "Befrienders KL (24 hours): +603-7627 2929",
    "HEAL national mental health helpline: 15555",
]


# ==================================================================
# 1. RECOMMENDATIONS FOR ONE STUDENT (rule-based)
# ==================================================================
# factor -> text for the student and for the counsellor
ADVICE = {
    'stress_level': {
        'student': "Break big tasks into small daily goals and plan short breaks. "
                   "When stress builds up, try slow breathing or a 10-minute walk.",
        'counsellor': "Review the student's workload together and teach stress-management skills "
                      "(relaxation, time planning). Contact the academic advisor if workload is the main cause.",
    },
    'anxiety_score': {
        'student': "Try slow breathing (breathe in for 4 seconds, out for 6) and write your worries down "
                   "so they are easier to handle. Limit caffeine, especially in the evening.",
        'counsellor': "Explore what triggers the anxiety and teach coping skills (grounding, "
                      "thought challenging). For Severe levels, consider a referral to campus health services.",
    },
    'depression_score': {
        'student': "Keep a simple daily routine, stay in contact with friends or family, and do small "
                   "activities you normally enjoy. Please talk to someone you trust or to the university counselling centre.",
        'counsellor': "Follow up personally and re-screen after the intervention. For Severe levels, ask about "
                      "safety and wellbeing in the first contact and consider a referral to a mental health professional.",
    },
    'sleep_hours': {
        'student': "Aim for at least 7 hours of sleep. Keep fixed sleep and wake times and avoid screens "
                   "for 30 minutes before bed.",
        'counsellor': "Discuss sleep habits and give sleep-hygiene guidance. Check whether late-night "
                      "studying or worry is the cause of the short sleep.",
    },
    'physical_activity': {
        'student': "Start small: a 20-minute walk three times a week, or join a campus sports club. "
                   "Even light exercise helps to reduce stress.",
        'counsellor': "Encourage regular physical activity and point the student to campus sports or "
                      "recreation programmes.",
    },
    'study_hours_per_day': {
        'student': "Very long study days reduce focus. Study in blocks (for example 45 minutes study, "
                   "10 minutes break) and keep at least one evening a week free.",
        'counsellor': "Review study habits and time management. Check whether the long hours come from "
                      "workload or from perfectionism.",
    },
}

# Order in which at-risk factors are listed (most serious first)
DEFAULT_ORDER = ['depression_score', 'anxiety_score', 'stress_level',
                 'sleep_hours', 'physical_activity', 'study_hours_per_day']


def flagged_factors(values):
    """Factors whose value is in an at-risk range (simple, transparent rules)."""
    flags = []
    for col in ('stress_level', 'anxiety_score', 'depression_score'):
        if values[col] in ('Moderate', 'Severe'):
            flags.append(col)
    if values['sleep_hours'] == 'Short':
        flags.append('sleep_hours')
    if values['physical_activity'] == 'Low':
        flags.append('physical_activity')
    if values['study_hours_per_day'] == 'Long':
        flags.append('study_hours_per_day')
    return flags


# ------------------------------------------------------------------
# Answer overview: where each answer sits on its scale (used by the
# result page and the counsellor plan window)
# ------------------------------------------------------------------
# key -> (levels shown on the scale, short explanation of why it matters)
OVERVIEW = [
    ('stress_level', ['Normal', 'Moderate', 'Severe'],
     "Stress that stays high for weeks drains energy and focus."),
    ('anxiety_score', ['Normal', 'Moderate', 'Severe'],
     "Constant worry makes it harder to rest, sleep and concentrate."),
    ('depression_score', ['Normal', 'Moderate', 'Severe'],
     "Low mood and loss of interest can lower motivation for study."),
    ('sleep_hours', ['Short', 'Normal', 'Long'],
     "Most adults need around 7 hours of sleep or more to recover."),
    ('physical_activity', ['Low', 'Medium', 'High'],
     "Regular activity helps to lower stress and improves sleep."),
    ('study_hours_per_day', ['Short', 'Normal', 'Long'],
     "Very long study days leave little time to rest and recover."),
]

STATUS_TEXT = {'ok': 'Healthy range', 'watch': 'Worth attention', 'high': 'Needs attention'}


def answer_overview(values):
    """
    Returns {'rows': [...], 'n_attention': int, 'attention': [labels]}.
    Each row: key, label, display, levels, index (position on the scale),
    status ('ok' | 'watch' | 'high'), status_text, why.
    The 'attention' rule is the same as flagged_factors().
    """
    flagged = set(flagged_factors(values))
    rows = []
    for key, levels, why in OVERVIEW:
        v = values[key]
        index = levels.index(v) if v in levels else None
        status = 'ok'
        if key in flagged:
            status = 'high' if v == 'Severe' else 'watch'
        rows.append({
            'key': key, 'label': FEATURE_LABELS[key], 'display': str(v),
            'levels': levels, 'index': index, 'status': status,
            'status_text': STATUS_TEXT[status], 'why': why,
        })
    attention = [r['label'] for r in rows if r['status'] != 'ok']
    return {'rows': rows, 'n_attention': len(attention), 'attention': attention}


def _is_severe(values, col):
    return values.get(col) == 'Severe'


def build_advice(values, risk_level):
    """
    values: dict of the six CFS inputs; risk_level: 'Low' | 'Medium' | 'High'.
    """
    flags = flagged_factors(values)

    flags.sort(key=lambda c: DEFAULT_ORDER.index(c))

    top = flags[:4]
    severe_dass = [c for c in ('depression_score', 'anxiety_score', 'stress_level') if _is_severe(values, c)]

    # ---------- student ----------
    tips = [{'factor': FEATURE_LABELS[c], 'text': ADVICE[c]['student']} for c in top]
    if not tips:
        tips = [{'factor': 'Keep it up',
                 'text': "Keep your current routine: regular sleep, physical activity and time with friends. "
                         "Retake this assessment during exam periods."}]

    show_support = risk_level == 'High' or _is_severe(values, 'depression_score')
    student = {
        'tips': tips,
        'see_counsellor': risk_level in ('High', 'Medium') or bool(severe_dass),
        'support_lines': SUPPORT_LINES if show_support else [],
        'disclaimer': "This is a screening result, not a medical diagnosis.",
    }

    # ---------- counsellor ----------
    actions = []
    if _is_severe(values, 'depression_score'):
        actions.append({'factor': 'Safety check',
                        'text': "Ask about safety and wellbeing in the first contact because the depression level is Severe."})
    for c in top:
        actions.append({'factor': FEATURE_LABELS[c], 'text': ADVICE[c]['counsellor']})

    if risk_level == 'High' and severe_dass:
        priority, followup = 'Urgent', "Contact the student as soon as possible and offer an appointment this week."
    elif risk_level == 'High':
        priority, followup = 'High', "Offer a counselling appointment within one to two weeks."
    elif risk_level == 'Medium':
        priority, followup = 'Monitor', "Invite the student to a check-in or a workshop and review again in a few weeks."
    else:
        priority, followup = 'Routine', "No action needed now. Encourage re-screening during exam periods."

    counsellor = {
        'priority': priority,
        'followup': followup,
        'actions': actions,
        'note': "",
    }
    return {'student': student, 'counsellor': counsellor}


# ==================================================================
# 2. RECOMMENDATIONS FOR MANY STUDENTS (cohort level)
# ==================================================================
GROUP_ACTIONS = {
    'stress_level': ("Stress-management workshop",
                     "Run a short workshop on stress management and time planning for high-risk students."),
    'anxiety_score': ("Anxiety coping sessions",
                      "Offer small-group sessions on grounding and coping skills, with referral for severe cases."),
    'depression_score': ("Active outreach",
                         "Contact these students personally rather than waiting for them to book, and screen for safety."),
    'sleep_hours': ("Sleep awareness campaign",
                    "Share sleep-hygiene tips and discourage all-night studying during exam weeks."),
    'physical_activity': ("Activity programme",
                          "Promote campus sports and walking groups, ideally scheduled around the timetable."),
    'study_hours_per_day': ("Study-habits support",
                            "Offer time-management and break-planning sessions."),
}


def _severity_score(a):
    score = 0
    for col in ('stress_level', 'anxiety_score', 'depression_score'):
        v = getattr(a, col)
        score += 2 if v == 'Severe' else 1 if v == 'Moderate' else 0
    score += 1 if a.sleep_hours == 'Short' else 0
    return score


def cohort_recommendations(assessments, max_actions=4, max_pending=15, max_checked=15):
    """
    assessments: list of Assessment rows (with the same fields as the database).
    Looks at the High-risk students and ranks the most common risk factors.
    """
    latest = {}
    for a in sorted(assessments, key=lambda a: (a.date, a.id), reverse=True):
        latest.setdefault(a.student_id, a)
    assessments = list(latest.values())
    total = len(assessments)
    high = [a for a in assessments if a.risk_level == 'High']
    n_high = len(high)

    result = {
        'total': total, 'n_high': n_high, 'n_followup': sum(a.risk_level in ('High', 'Medium') for a in assessments),
        'pct_high': round(n_high / total * 100, 1) if total else 0.0,
        'factor_rates': [], 'actions': [], 'priority': [], 'checked': [], 'n_checked': 0,
        'message': '',
    }

    if n_high == 0:
        result['message'] = "No high-risk students at the moment. Keep monitoring new assessments."

    rates = []
    for col in FEATURES:
        count = 0
        for a in high:
            values = {c: getattr(a, c) for c in FEATURES}
            if col in flagged_factors(values):
                count += 1
        if count:
            rates.append({'feature': col, 'label': FEATURE_LABELS[col],
                          'count': count, 'pct': round(count / n_high * 100)})
    rates.sort(key=lambda r: r['pct'], reverse=True)
    result['factor_rates'] = rates

    for r in rates[:max_actions]:
        title, text = GROUP_ACTIONS[r['feature']]
        result['actions'].append({
            'title': title, 'text': text,
            'reach': f"{r['count']} of {n_high} high-risk students ({r['pct']}%) - {r['label']}",
        })

    def row(a):
        reasons = []
        for col, label in (('depression_score', 'Depression'), ('anxiety_score', 'Anxiety'), ('stress_level', 'Stress')):
            if getattr(a, col) == 'Severe':
                reasons.append(f"{label} Severe")
        if a.sleep_hours == 'Short':
            reasons.append("Short sleep")
        done_at = getattr(a, 'reviewed_at', None)
        return {
            'id': a.id, 'name': a.student_name, 'student_id': a.student_id,
            'reason': a.risk_level + ' risk' + (': ' + ', '.join(reasons) if reasons else ''),
            'sev': (100 if a.risk_level == 'High' else 0) + _severity_score(a),
            'checked_on': done_at.strftime('%d %b %Y') if done_at else '',
        }

    ranked = sorted([a for a in assessments if a.risk_level in ('High', 'Medium')], key=lambda a: (a.risk_level == 'High', _severity_score(a)), reverse=True)
    pending = [a for a in ranked if not getattr(a, 'reviewed', False)]
    checked = [a for a in ranked if getattr(a, 'reviewed', False)]
    checked.sort(key=lambda a: a.reviewed_at.timestamp() if getattr(a, 'reviewed_at', None) else 0, reverse=True)
    result['priority'] = [row(a) for a in pending[:max_pending]]
    result['checked'] = [row(a) for a in checked[:max_checked]]
    result['n_checked'] = len(checked)

    top = rates[0]['label'].lower() if rates else 'the listed factors'
    result['message'] = (f"{n_high} of {total} students ({result['pct_high']}%) are high risk. "
                         f"The most common factor among them is {top}.")
    return result
