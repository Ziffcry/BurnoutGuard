"""Read only the configuration beside this file, even when launched elsewhere."""

from pathlib import Path

from dotenv import dotenv_values

# Disable interpolation so a shell key cannot be substituted into a local value.
_config = dotenv_values(Path(__file__).with_name(".env"), interpolate=False)


def _setting(name):
    return (_config.get(name) or "").strip()


GEMINI_API_KEY = _setting("GEMINI_API_KEY")
GEMINI_MODEL = _setting("GEMINI_MODEL")
SECRET_KEY = _setting("SECRET_KEY")
COUNSELLOR_INVITE_CODE = _setting("COUNSELLOR_INVITE_CODE")
