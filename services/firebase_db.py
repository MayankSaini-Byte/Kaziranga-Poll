import os
import time
from datetime import datetime
import firebase_admin
from firebase_admin import credentials, db

USE_MOCK_DATA = os.environ.get("USE_MOCK_DATA", "false").lower() == "true"

# Mock database for development
_mock_db = {}

def init_firebase():
    global USE_MOCK_DATA
    if USE_MOCK_DATA:
        return
        
    try:
        cred_json = os.environ.get("FIREBASE_CREDENTIALS_JSON")
        cred_path = os.environ.get("FIREBASE_CREDENTIALS_PATH")
        db_url = os.environ.get("FIREBASE_DB_URL")
        
        if not (cred_json or cred_path) or not db_url:
            print("Missing Firebase credentials. Using mock DB.")
            USE_MOCK_DATA = True
            return
            
        if not firebase_admin._apps:
            if cred_json:
                import json
                cred_dict = json.loads(cred_json)
                cred = credentials.Certificate(cred_dict)
            else:
                cred = credentials.Certificate(cred_path)
                
            firebase_admin.initialize_app(cred, {
                'databaseURL': db_url
            })
    except Exception as e:
        print(f"Failed to initialize Firebase: {e}")
        USE_MOCK_DATA = True

def get_end_timestamp(end_time_str):
    if not end_time_str:
        return None
    try:
        dt_str = end_time_str.replace(' ', 'T')
        dt = datetime.fromisoformat(dt_str)
        return int(dt.timestamp() * 1000)
    except Exception:
        return None

def get_polls():
    """
    Fetches all polls from Firebase.
    """
    if USE_MOCK_DATA:
        polls = []
        for pid, data in list(_mock_db.items()):
            if isinstance(data, dict) and "Title" in data:
                polls.append(data.copy())
        if not polls:
            # Removed the hard-coded default polls
            pass
        
        for p in polls:
            pid = p["Poll ID"]
            p["results"] = get_poll_results(pid)
            p["End Timestamp"] = get_end_timestamp(p.get("End Time"))
        return polls

    try:
        ref = db.reference('polls')
        polls_data = ref.get() or {}
        polls = []
        for poll_id, data in polls_data.items():
            if not isinstance(data, dict):
                continue
            poll = {
                "Poll ID": poll_id,
                "Title": data.get("Title", ""),
                "IsActive": data.get("IsActive", False),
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
            poll["results"] = get_poll_results(poll_id)
            poll["End Timestamp"] = get_end_timestamp(poll.get("End Time"))
            
            if poll["IsActive"] and poll["End Timestamp"]:
                if time.time() * 1000 > poll["End Timestamp"]:
                    poll["IsActive"] = False
                    
            polls.append(poll)
        return polls
    except Exception as e:
        print(f"Error getting polls: {e}")
        return []

def save_poll(poll_id, poll_data):
    if USE_MOCK_DATA:
        if not poll_id:
            import uuid
            poll_id = str(uuid.uuid4())
        poll_data["Poll ID"] = poll_id
        if poll_id not in _mock_db:
            _mock_db[poll_id] = {"1": 0, "2": 0, "3": 0, "4": 0}
        _mock_db[poll_id].update(poll_data)
        return poll_id

    try:
        if not poll_id:
            ref = db.reference('polls').push()
            poll_id = ref.key
        else:
            ref = db.reference(f'polls/{poll_id}')
            
        existing = ref.get() or {}
        votes = existing.get("votes", {"option_1": 0, "option_2": 0, "option_3": 0, "option_4": 0})
        
        poll_data["votes"] = votes
        ref.set(poll_data)
        return poll_id
    except Exception as e:
        print(f"Error saving poll: {e}")
        return None

def delete_poll(poll_id):
    if USE_MOCK_DATA:
        if poll_id in _mock_db:
            del _mock_db[poll_id]
        return True
    try:
        db.reference(f'polls/{poll_id}').delete()
        return True
    except Exception as e:
        print(f"Error deleting poll: {e}")
        return False

def is_user_admin(email, uid):
    if USE_MOCK_DATA:
        return True
    try:
        ref = db.reference('admins')
        admins = ref.get()
        if not admins:
            # Smart Bootstrapping: If admins node is empty, add this first user as master admin
            ref.child(uid).set({
                "email": email,
                "role": "master",
                "created_at": time.time()
            })
            return True
            
        email_lower = email.lower() if email else ""
        print(f"DEBUG is_user_admin: email_lower='{email_lower}', uid='{uid}', admins={admins}")
        
        if isinstance(admins, dict):
            if uid in admins:
                return True
            for admin_key, info in admins.items():
                if isinstance(info, dict):
                    admin_email = info.get("email", "")
                    if admin_email and admin_email.lower() == email_lower:
                        return True
                elif isinstance(info, str):
                    if info.lower() == email_lower or info == uid:
                        return True
            return False
            
        elif isinstance(admins, list):
            for info in admins:
                if info is None:
                    continue
                if isinstance(info, dict):
                    admin_email = info.get("email", "")
                    if admin_email and admin_email.lower() == email_lower:
                        return True
                elif isinstance(info, str):
                    if info.lower() == email_lower or info == uid:
                        return True
            return False
            
        return False
    except Exception as e:
        print(f"Error verifying admin: {e}")
        return False

def record_vote(poll_id, option_index):
    """
    Records a vote for a specific poll and option.
    Option index should be 1, 2, 3, or 4.
    """
    if USE_MOCK_DATA:
        if poll_id not in _mock_db:
            _mock_db[poll_id] = {"1": 0, "2": 0, "3": 0, "4": 0}
        
        opt_key = str(option_index)
        _mock_db[poll_id][opt_key] = _mock_db[poll_id].get(opt_key, 0) + 1
        return True
        
    try:
        ref = db.reference(f'polls/{poll_id}/votes/option_{option_index}')
        ref.transaction(lambda current_votes: (current_votes or 0) + 1)
        return True
    except Exception as e:
        print(f"Error recording vote: {e}")
        return False

def get_poll_results(poll_id):
    """
    Returns the vote counts for a specific poll.
    """
    if USE_MOCK_DATA:
        p_data = _mock_db.get(poll_id, {})
        return {
            "1": p_data.get("1", 0),
            "2": p_data.get("2", 0),
            "3": p_data.get("3", 0),
            "4": p_data.get("4", 0)
        }
        
    try:
        ref = db.reference(f'polls/{poll_id}/votes')
        data = ref.get() or {}
        return {
            "1": data.get("option_1", 0),
            "2": data.get("option_2", 0),
            "3": data.get("option_3", 0),
            "4": data.get("option_4", 0)
        }
    except Exception as e:
        print(f"Error getting results: {e}")
        return {"1": 0, "2": 0, "3": 0, "4": 0}

def change_vote(poll_id, old_option_index, new_option_index):
    """
    Decrements old option and increments new option.
    """
    if USE_MOCK_DATA:
        if poll_id not in _mock_db:
            _mock_db[poll_id] = {"1": 0, "2": 0, "3": 0, "4": 0}
            
        old_key = str(old_option_index)
        new_key = str(new_option_index)
        
        if _mock_db[poll_id].get(old_key, 0) > 0:
            _mock_db[poll_id][old_key] -= 1
            
        _mock_db[poll_id][new_key] = _mock_db[poll_id].get(new_key, 0) + 1
        return True
        
    try:
        old_ref = db.reference(f'polls/{poll_id}/votes/option_{old_option_index}')
        new_ref = db.reference(f'polls/{poll_id}/votes/option_{new_option_index}')
        
        old_ref.transaction(lambda current: max(0, (current or 0) - 1))
        new_ref.transaction(lambda current: (current or 0) + 1)
        return True
    except Exception as e:
        print(f"Error changing vote: {e}")
        return False

def remove_vote(poll_id, option_index):
    """
    Decrements option count.
    """
    if USE_MOCK_DATA:
        if poll_id not in _mock_db:
            _mock_db[poll_id] = {"1": 0, "2": 0, "3": 0, "4": 0}
            
        opt_key = str(option_index)
        if _mock_db[poll_id].get(opt_key, 0) > 0:
            _mock_db[poll_id][opt_key] -= 1
        return True
        
    try:
        ref = db.reference(f'polls/{poll_id}/votes/option_{option_index}')
        ref.transaction(lambda current: max(0, (current or 0) - 1))
        return True
    except Exception as e:
        print(f"Error removing vote: {e}")
        return False

def get_or_create_poll_start_time(poll_id):
    current_time = time.time()
    if USE_MOCK_DATA:
        if poll_id not in _mock_db:
            _mock_db[poll_id] = {"1": 0, "2": 0, "3": 0, "4": 0}
        if "start_time" not in _mock_db[poll_id]:
            _mock_db[poll_id]["start_time"] = current_time
        return _mock_db[poll_id]["start_time"]
    try:
        ref = db.reference(f'polls/{poll_id}/start_time')
        start_time = ref.get()
        if start_time is None:
            ref.set(current_time)
            return current_time
        return float(start_time)
    except Exception as e:
        print(f"Error with start time: {e}")
        return current_time


