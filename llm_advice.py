"""Optional Gemini advice. Only a key in this project's own .env enables it."""

import settings
import json
import re
import urllib.error
import urllib.request

DEFAULT_URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
DEFAULT_MODEL = "gemini-3.5-flash-lite"


def enabled():
    return bool(settings.GEMINI_API_KEY)


# ------------------------------------------------------------------
# Prompt
# ------------------------------------------------------------------
def build_prompt(audience, values, risk_level, flagged_labels):
    """audience: 'student' or 'counsellor'. No personal identifiers are used."""
    answers = "\n".join(f"- {k}: {v}" for k, v in values.items())

    flagged_text = ", ".join(flagged_labels) if flagged_labels else "none"

    if audience == "student":
        task = (
            "Write for the STUDENT, in second person ('you').\n"
            "Line 1: one short sentence that explains why the screening result is "
            f"{risk_level} risk, using the at-risk answers above.\n"
            "Then 3 or 4 bullet points (each starting with '- ') with practical steps the "
            "student can take, tied to the at-risk answers. Keep every bullet under 25 words.\n"
            "If the risk is High or depression is Severe, the last bullet must encourage "
            "contacting the university counselling centre."
        )
    else:
        task = (
            "Write for the UNIVERSITY COUNSELLOR, referring to 'the student'.\n"
            f"Line 1: one short sentence summarising why the student is {risk_level} risk.\n"
            "Then 3 or 4 bullet points (each starting with '- ') with suggested focus areas "
            "for the first session and possible referrals. Keep every bullet under 30 words.\n"
            "If depression is Severe, the first bullet must be to check the student's safety "
            "and wellbeing."
        )

    return (
        "You write short, supportive advice for a university student burnout screening system.\n"
        "The risk level comes from a Random Forest model that was trained on student survey data.\n\n"
        f"Predicted risk level: {risk_level}\n"
        f"Student answers (DASS-21 levels and study, sleep and activity habits):\n{answers}\n"
        f"Answers in an at-risk range: {flagged_text}\n"
        "\n"
        f"{task}\n\n"
        "Rules:\n"
        "- This is screening support, not a diagnosis. Do not name medical conditions or medicines.\n"
        "- Use only the information above. Do not invent facts about the student.\n"
        "- Do not include phone numbers, links or names.\n"
        "- Plain, kind English. No headings, no bold, no emojis.\n"
        "- Total length: under 130 words.\n"
    )


# ------------------------------------------------------------------
# API call (standard library only, no extra package needed)
# ------------------------------------------------------------------
def _extract_text(data):
    """Reads the generated text from the Interactions API response (and the older shapes)."""
    if isinstance(data, dict):
        if isinstance(data.get("output_text"), str):
            return data["output_text"]
        parts = []
        for step in data.get("steps", []) or []:
            if step.get("type") == "model_output":
                for block in step.get("content", []) or []:
                    if block.get("type") == "text" and block.get("text"):
                        parts.append(block["text"])
        if parts:
            return "\n".join(parts)
        for cand in data.get("candidates", []) or []:          # older generateContent shape
            for part in (cand.get("content") or {}).get("parts", []) or []:
                if part.get("text"):
                    parts.append(part["text"])
        if parts:
            return "\n".join(parts)
    return None


def call_gemini(prompt, timeout=25):
    key = settings.GEMINI_API_KEY
    if not key:
        return None
    url = DEFAULT_URL
    model = (settings.GEMINI_MODEL or DEFAULT_MODEL)
    body = json.dumps({"model": model, "input": prompt}).encode("utf-8")
    req = urllib.request.Request(
        url, data=body, method="POST",
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return _extract_text(json.loads(resp.read().decode("utf-8")))
    except (urllib.error.URLError, TimeoutError, ValueError, OSError):
        return None


# ------------------------------------------------------------------
# Clean-up: split into one summary line + bullets, drop unsafe lines
# ------------------------------------------------------------------
_UNSAFE = re.compile(r"(https?://|www\.|\d[\d\s\-+()]{6,}\d)")


# Screen explicit risk labels in the summary and recommendations before display.
_RISK_LABEL = r"(low|medium|moderate|high)"
_RISK_TERM = r"(?:(?:academic|burnout|overall)[\s-]+)*risk"
_RISK_STATEMENTS = (
    re.compile(r"\b" + _RISK_LABEL + r"[\s-]+" + _RISK_TERM + r"\b", re.I),
    re.compile(r"\b(?:risk(?:\s+(?:level|category|score|classification))?|assessment result)"
               r"\s*(?:(?:is|was|of)\s+|[:=]\s*)?(?:very\s+)?" + _RISK_LABEL + r"\b", re.I),
)


def risk_labels_match(advice, risk_level):
    """Reject explicit conflicting risk labels, including in previously saved advice."""
    summary = advice.get("summary", "")
    bullets = advice.get("bullets", [])
    if not isinstance(summary, str) or not isinstance(bullets, list):
        return False
    for line in [summary, *bullets]:
        if not isinstance(line, str):
            return False
        for pattern in _RISK_STATEMENTS:
            for label in pattern.findall(line):
                label = label.lower()
                if ("medium" if label == "moderate" else label) != risk_level.lower():
                    return False
    return True


def parse_output(text):
    if not text:
        return None
    summary, bullets = "", []
    for raw in text.splitlines():
        line = raw.strip()
        if not line or _UNSAFE.search(line):
            continue
        is_bullet = line[0] in "-*•"
        line = re.sub(r"^[-*•]\s*", "", line).replace("**", "").strip()
        if not line:
            continue
        if is_bullet:
            bullets.append(line)
        elif not summary:
            summary = line
        else:
            bullets.append(line)
    if not summary and not bullets:
        return None
    return {"summary": summary, "bullets": bullets[:5]}


def generate(audience, values, risk_level, flagged_labels):
    """Returns {'available': True, 'summary': ..., 'bullets': [...]} or {'available': False}."""
    if not enabled():
        return {"available": False}
    prompt = build_prompt(audience, values, risk_level, flagged_labels)
    parsed = parse_output(call_gemini(prompt))
    if not parsed or not risk_labels_match(parsed, risk_level):
        return {"available": False}
    parsed["available"] = True
    parsed["source"] = (settings.GEMINI_MODEL or DEFAULT_MODEL)
    return parsed


# ------------------------------------------------------------------
# Group actions for the whole high-risk group (dashboard)
# ------------------------------------------------------------------
def build_group_prompt(cohort):
    """cohort: dict from xai.cohort_recommendations. Only totals are sent (no names, no IDs)."""
    lines = "\n".join(
        f"- {r['label']}: {r['count']} of {cohort['n_high']} high-risk students ({r['pct']}%)"
        for r in cohort["factor_rates"]
    )
    return (
        "You help a university counselling centre plan GROUP support for students at risk of burnout.\n"
        f"Students assessed: {cohort['total']}. High risk (Random Forest screening result): "
        f"{cohort['n_high']} ({cohort['pct_high']}%).\n"
        "Among the high-risk students, these factors are in an at-risk range:\n"
        f"{lines}\n\n"
        "Write 3 or 4 group actions (workshops, campaigns or programmes) for the factors with the "
        "highest percentages. Use one line per action, in exactly this format:\n"
        "Factor | Action title | One sentence saying what to run and for whom\n"
        "Rules:\n"
        "- Copy Factor exactly from the list above. Use each factor at most once.\n"
        "- Action title: under 6 words. Sentence: under 28 words.\n"
        "- Screening support, not a diagnosis. Do not name medical conditions or medicines.\n"
        "- Use only the information above. Do not mention individual students.\n"
        "- Do not include phone numbers, links or names.\n"
        "- Plain English. No headings, no bold, no numbering, no emojis.\n"
    )


def parse_group_actions(text, cohort):
    """Turns 'Factor | Title | Sentence' lines into action dicts. Unknown factors are dropped."""
    if not text:
        return []
    by_label = {r["label"].lower(): r for r in cohort["factor_rates"]}
    actions, used = [], set()
    for raw in text.splitlines():
        line = re.sub(r"^[\s\-*\u2022\d.)]+", "", raw).replace("**", "").strip()
        if "|" not in line or _UNSAFE.search(line):
            continue
        parts = [p.strip() for p in line.split("|")]
        if len(parts) < 3:
            continue
        factor, title, sentence = parts[0], parts[1], " ".join(parts[2:])
        rate = by_label.get(factor.lower())
        if not rate or rate["feature"] in used or not title or not sentence:
            continue
        used.add(rate["feature"])
        actions.append({
            "title": title[:70], "text": sentence[:260], "factor": rate["feature"],
            "reach": f"{rate['count']} of {cohort['n_high']} high-risk students ({rate['pct']}%) - {rate['label']}",
        })
    return actions[:4]


def generate_group_actions(cohort):
    """Returns {'available': True, 'actions': [...]} or {'available': False}."""
    if not enabled() or not cohort.get("n_high") or not cohort.get("factor_rates"):
        return {"available": False}
    actions = parse_group_actions(call_gemini(build_group_prompt(cohort)), cohort)
    if not actions:
        return {"available": False}
    return {"available": True, "actions": actions,
            "source": (settings.GEMINI_MODEL or DEFAULT_MODEL)}
