import os
import sys
import json
import firebase_admin
from firebase_admin import credentials, db
from dotenv import load_dotenv

def add_admins():
    # Go up one directory if needed or just use current
    load_dotenv()
    
    cred_path = os.environ.get("FIREBASE_CREDENTIALS_PATH", "firebase_credentials.json")
    cred_json = os.environ.get("FIREBASE_CREDENTIALS_JSON")
    db_url = os.environ.get("FIREBASE_DB_URL")
    
    print(f"DB URL: {db_url}")
    print(f"Cred Path: {cred_path}")
    
    try:
        if cred_json:
            cred_dict = json.loads(cred_json)
            cred = credentials.Certificate(cred_dict)
        else:
            cred = credentials.Certificate(cred_path)
            
        if not firebase_admin._apps:
            firebase_admin.initialize_app(cred, {'databaseURL': db_url})
            
        ref = db.reference('admins')
        
        # Add the two UIDs given by the user
        uids_to_add = [
            'fwpgzNbiG1hEpom9wk5i9JGsjlg2',
            'a3aGcEfSs7NC6J1txfRiLPBPzZM2'
        ]
        
        for uid in uids_to_add:
            print(f"Adding UID: {uid}")
            ref.child(uid).set({
                'email': 'added_manually@email-password.local',
                'role': 'admin'
            })
            
        print("Updated admins node:")
        print(ref.get())
        
    except Exception as e:
        print(f"Error: {e}")

if __name__ == "__main__":
    add_admins()
