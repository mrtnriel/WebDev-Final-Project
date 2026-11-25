from flask import Blueprint

uploads_bp = Blueprint('uploads', __name__)

from app.blueprints.uploads import routes
