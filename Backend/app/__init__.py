from flask import Flask, jsonify
from flask_cors import CORS
from app.config import Config
from app.db import init_db_pool
from app.utils.cloudinary_helper import init_cloudinary
from app.utils.responses import error_response, success_response

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    
    # Enable Cross-Origin Resource Sharing for frontend access
    CORS(app, resources={r"/api/*": {"origins": "*"}})
    
    # Initialize Database Pool & Cloudinary
    with app.app_context():
        try:
            init_db_pool(app)
        except Exception as e:
            app.logger.warning(f"Database pool warning: {e}")
        
        try:
            init_cloudinary(app)
        except Exception as e:
            app.logger.warning(f"Cloudinary warning: {e}")

    # Health check route
    @app.route('/api/v1/health', methods=['GET'])
    def health_check():
        return success_response({
            "service": "Flicksy Backend API",
            "version": "1.0.0",
            "status": "online"
        }, "Flicksy API is running smoothly.")

    # Global Error Handlers
    @app.errorhandler(400)
    def bad_request(error):
        return error_response("Bad Request: Please check your request parameters or JSON body.", 400)

    @app.errorhandler(404)
    def not_found(error):
        return error_response("Endpoint or resource not found.", 404)

    @app.errorhandler(405)
    def method_not_allowed(error):
        return error_response("HTTP method not allowed for this endpoint.", 405)

    @app.errorhandler(500)
    def internal_server_error(error):
        app.logger.error(f"Internal Error: {error}")
        return error_response("An unexpected internal server error occurred.", 500)

    # Register blueprints (will be added as we build each module)
    register_blueprints(app)

    return app

def register_blueprints(app):
    from app.blueprints.auth import auth_bp
    from app.blueprints.marketplace import marketplace_bp
    from app.blueprints.users import users_bp
    from app.blueprints.uploads import uploads_bp
    from app.blueprints.vendor import vendor_bp
    from app.blueprints.bookings import bookings_bp
    from app.blueprints.payments import payments_bp
    from app.blueprints.reviews import reviews_bp
    from app.blueprints.chat import chat_bp
    from app.blueprints.notifications import notifications_bp
    from app.blueprints.admin import admin_bp
    
    app.register_blueprint(auth_bp, url_prefix='/api/v1/auth')
    app.register_blueprint(marketplace_bp, url_prefix='/api/v1/marketplace')
    app.register_blueprint(users_bp, url_prefix='/api/v1/users')
    app.register_blueprint(uploads_bp, url_prefix='/api/v1/uploads')
    app.register_blueprint(vendor_bp, url_prefix='/api/v1/vendor')
    app.register_blueprint(bookings_bp, url_prefix='/api/v1/bookings')
    app.register_blueprint(payments_bp, url_prefix='/api/v1/payments')
    app.register_blueprint(reviews_bp, url_prefix='/api/v1/reviews')
    app.register_blueprint(chat_bp, url_prefix='/api/v1/conversations')
    app.register_blueprint(notifications_bp, url_prefix='/api/v1/notifications')
    app.register_blueprint(admin_bp, url_prefix='/api/v1/admin')
