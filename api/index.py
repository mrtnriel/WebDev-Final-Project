import os
import sys
from flask import redirect

# Add Backend/ to Python path so `from app import create_app` resolves cleanly
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "Backend"))

from app import create_app

app = create_app()


@app.route("/")
def serve_root():
    return redirect("/index.html", code=302)
