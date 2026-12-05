import os
import sys

# Add Backend/ to Python path so `from app import create_app` resolves cleanly
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "Backend"))

from app import create_app

app = create_app()
