# BurnoutGuard : University Student Burnout Risk Prediction System using RF Algorithm with Gemini Based Adviced

BurnoutGuard is a final year project for screening academic burnout risk among university students. It combines a Random Forest implemented in Python with a Flask dashboard for counsellors. **No API key is required to run the demo.**

The model estimates Low, Medium or High risk from study hours, sleep duration, physical activity and three DASS-21 measures covering stress, anxiety and depression. The estimate supports an initial conversation with a counsellor. It cannot diagnose burnout.

## Counsellor dashboard

[Explore the full student assessment and counsellor workflow (PDF, 18 pages)](docs/BurnoutGuard-UI.pdf)

This example uses 24 fictional assessments.

![Counsellor dashboard showing risk levels, model feature importance and DASS-21 results for 24 fictional assessments](docs/screenshots/counsellor-dashboard.png)

<details>
<summary>View the student homepage</summary>

![BurnoutGuard homepage with the student self-assessment and counsellor login](docs/screenshots/student-homepage.webp)

</details>

## Run locally

Use Python 3.10 or 3.11. Open a terminal in the folder containing `app.py`. The fitted model and its encoders are included in `model/cfs.joblib`.

### Windows PowerShell

```powershell
py -3.10 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

### macOS or Linux

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

Open [BurnoutGuard](http://127.0.0.1:5001) in a browser. Some styles and chart libraries load from public CDNs.

## Explore the demo

1. Choose **Start Self-Assessment**. Use a fictional name and student ID, complete the form and review the guidance.
2. Submit another assessment with the same ID to see changes over time.
3. Open **Counsellor Login** and choose **Create account**. Sign in with the credentials you just created.
4. Under **Student Monitoring**, search for the demo student and choose **View profile**. Review the history, support plan and private notes. Use the follow-up list to record a review or undo it.

The first run creates an empty SQLite database in `instance/`. This demo allows local account creation by default. Use fictional records because counsellors with access to the dashboard can view assessment results.

## Optional Gemini advice

The default setup uses local predictions and built-in guidance. It ignores the computer's `GEMINI_API_KEY` and settings from other projects.

To enable Gemini, copy `.env.example` to `.env` beside `app.py`. Enter your own key in `GEMINI_API_KEY` and restart the app. Never commit your local `.env`. To turn Gemini off, clear the key and restart.

When enabled, Gemini can receive assessment categories, risk levels, assessment trends or group statistics to generate advice. The prompts omit student names, student IDs and private counsellor notes.

| Optional setting in `.env` | Purpose |
| --- | --- |
| `GEMINI_MODEL` | Override the model used for Gemini advice. |
| `SECRET_KEY` | Set a private Flask session secret. If empty, sessions expire when the server restarts. |
| `COUNSELLOR_INVITE_CODE` | Require an invite code when creating a counsellor account. |

## Project files

| Path | Purpose |
| --- | --- |
| `app.py` | Flask routes, assessment scoring, sign-in and database tables |
| `rf_scratch.py`, `model/cfs.joblib` | Random Forest implementation and fitted six-feature model |
| `xai.py` | Built-in advice and follow-up priorities |
| `llm_advice.py`, `settings.py` | Optional Gemini integration and local configuration |
| `templates/`, `static/` | Pages, styling, charts and images |
