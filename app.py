import os
from flask import Flask, render_template, jsonify, request, session, redirect
from dotenv import load_dotenv
from datetime import datetime
import pytz
from firebase_admin import auth as firebase_auth

# Load environment variables
load_dotenv()

from services import firebase_db

app = Flask(__name__)
app.secret_key = os.environ.get("FLASK_SECRET_KEY", "fallback_dev_key")

# Initialize Firebase
firebase_db.init_firebase()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/polls')
def polls():
    return render_template('polls.html')

@app.route('/admin/login')
def admin_login():
    if session.get("is_admin"):
        return redirect('/admin')
        
    config = {
        "apiKey": os.environ.get("FIREBASE_API_KEY", ""),
        "authDomain": os.environ.get("FIREBASE_AUTH_DOMAIN", ""),
        "projectId": os.environ.get("FIREBASE_PROJECT_ID", ""),
        "storageBucket": os.environ.get("FIREBASE_STORAGE_BUCKET", ""),
        "messagingSenderId": os.environ.get("FIREBASE_MESSAGING_SENDER_ID", ""),
        "appId": os.environ.get("FIREBASE_APP_ID", ""),
        "measurementId": os.environ.get("FIREBASE_MEASUREMENT_ID", "")
    }
    return render_template('admin_login.html', firebase_config=config)

@app.route('/admin')
def admin_dashboard():
    if not session.get("is_admin"):
        return redirect('/admin/login')
    return render_template('admin.html')

@app.route('/admin/logout')
def admin_logout():
    session.pop("is_admin", None)
    return redirect('/')

@app.route('/api/polls', methods=['GET'])
def api_polls():
    all_polls = firebase_db.get_polls()
    
    active_polls = []
    previous_polls = []
    
    for poll in all_polls:
        poll_id = str(poll["Poll ID"])
        poll["user_voted_option"] = session.get(f"voted_{poll_id}", False)
        
        if poll.get("IsActive", False):
            active_polls.append(poll)
        else:
            previous_polls.append(poll)
            
    return jsonify({
        "all": all_polls,
        "active": active_polls,
        "previous": previous_polls
    })

@app.route('/api/vote', methods=['POST'])
def api_vote():
    data = request.json
    poll_id = str(data.get("poll_id"))
    option = str(data.get("option"))
    
    if not poll_id or not option:
        return jsonify({"error": "Missing parameters"}), 400
        
    session_key = f"voted_{poll_id}"
    previous_vote = session.get(session_key)
    
    unvoted = False
    if previous_vote:
        if previous_vote == option:
            # Retract/remove the vote
            success = firebase_db.remove_vote(poll_id, option)
            unvoted = True
        else:
            success = firebase_db.change_vote(poll_id, previous_vote, option)
    else:
        success = firebase_db.record_vote(poll_id, option)
    
    if success:
        if unvoted:
            session.pop(session_key, None)
        else:
            session[session_key] = option
        return jsonify({
            "success": True, 
            "unvoted": unvoted,
            "results": firebase_db.get_poll_results(poll_id)
        })
    else:
        return jsonify({"error": "Failed to record vote"}), 500

@app.route('/api/admin/verify_token', methods=['POST'])
def verify_token():
    data = request.json or {}
    id_token = data.get("idToken")
    if not id_token:
        return jsonify({"error": "Missing token"}), 400
        
    if firebase_db.USE_MOCK_DATA:
        session["is_admin"] = True
        return jsonify({"success": True})
        
    try:
        decoded_token = firebase_auth.verify_id_token(id_token)
        email = decoded_token.get("email")
        uid = decoded_token.get("uid")
        print(f"DEBUG verify_token: email='{email}', uid='{uid}'")
        
        if firebase_db.is_user_admin(email, uid):
            print("DEBUG: User is admin")
            session["is_admin"] = True
            return jsonify({"success": True})
        else:
            print("DEBUG: User is NOT admin")
            return jsonify({"error": "Forbidden: You are not authorized as an admin."}), 403
            
    except Exception as e:
        return jsonify({"error": f"Invalid token: {e}"}), 401

@app.route('/api/admin/polls', methods=['POST'])
def create_poll():
    if not session.get("is_admin"):
        return jsonify({"error": "Unauthorized"}), 401
        
    data = request.json or {}
    
    poll_data = {
        "Title": data.get("Title", ""),
        "IsActive": bool(data.get("IsActive", False)),
        "End Time": data.get("End Time", ""),
        "Winning Option": data.get("Winning Option", ""),
        "Option 1": data.get("Option 1", ""),
        "Option 2": data.get("Option 2", ""),
        "Option 3": data.get("Option 3", ""),
        "Option 4": data.get("Option 4", ""),
        "Session Link": data.get("Session Link", ""),
        "Youtube Link": data.get("Youtube Link", ""),
        "Image URL": data.get("Image URL", ""),
        "Host": data.get("Host", "")
    }
    
    poll_id = firebase_db.save_poll(None, poll_data)
    if poll_id:
        return jsonify({"success": True, "poll_id": poll_id})
    else:
        return jsonify({"error": "Failed to create poll"}), 500

@app.route('/api/admin/polls/<poll_id>', methods=['PUT', 'DELETE'])
def update_delete_poll(poll_id):
    if not session.get("is_admin"):
        return jsonify({"error": "Unauthorized"}), 401
        
    if request.method == 'DELETE':
        if firebase_db.delete_poll(poll_id):
            return jsonify({"success": True})
        return jsonify({"error": "Failed to delete poll"}), 500
        
    data = request.json or {}
    poll_data = {
        "Title": data.get("Title", ""),
        "IsActive": bool(data.get("IsActive", False)),
        "End Time": data.get("End Time", ""),
        "Winning Option": data.get("Winning Option", ""),
        "Option 1": data.get("Option 1", ""),
        "Option 2": data.get("Option 2", ""),
        "Option 3": data.get("Option 3", ""),
        "Option 4": data.get("Option 4", ""),
        "Session Link": data.get("Session Link", ""),
        "Youtube Link": data.get("Youtube Link", ""),
        "Image URL": data.get("Image URL", ""),
        "Host": data.get("Host", "")
    }
    
    updated_id = firebase_db.save_poll(poll_id, poll_data)
    if updated_id:
        return jsonify({"success": True})
    return jsonify({"error": "Failed to update poll"}), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)

