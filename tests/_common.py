"""Shared test setup. Every test runs from a clean clone: paths come from the repo, not from a machine."""
import os, shutil, tempfile
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
URL = (ROOT / 'index.html').as_uri() + '?mode=manual'   # the machine pages (studio); the MPC (the default screen) is tested with INST_URL
INST_URL = (ROOT / 'index.html').as_uri()
DIST_URL = (ROOT / 'dist' / 'DJ_Beat_Creator.html').as_uri()
OUT = Path(os.environ.get('BC16_TEST_OUT') or tempfile.mkdtemp(prefix='bc16test_'))
OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get('BC16_CHROME') or next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser') if os.path.exists(p)), None) or shutil.which('google-chrome') or shutil.which('chromium')
LAUNCH_ARGS = ['--autoplay-policy=no-user-gesture-required']
def out(name): return str(OUT / name)
