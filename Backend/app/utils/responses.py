from flask import jsonify

def success_response(data=None, message="Success", status_code=200):
    payload = {
        "status": "success",
        "message": message,
        "data": data if data is not None else {}
    }
    return jsonify(payload), status_code

def error_response(message="An error occurred", status_code=400, details=None):
    payload = {
        "status": "error",
        "message": message
    }
    if details is not None:
        payload["details"] = details
    return jsonify(payload), status_code
