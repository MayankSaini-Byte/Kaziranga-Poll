from flask import current_app
import os
import requests
import csv
from io import StringIO

# Try to load google credentials, but allow mock data fallback
USE_MOCK_DATA = os.environ.get("USE_MOCK_DATA", "false").lower() == "true"

def get_polls():
    """
    Fetches polls from the published Google Sheet CSV and parses them.
    Expects headers: Active, Title, Option 1, Option 2, Option 3, Option 4, Session Link, Youtube Link
    """
    if USE_MOCK_DATA:
        return get_mock_polls()

    url = os.environ.get('GOOGLE_SHEET_CSV_URL')
    
    if not url:
        return get_mock_polls()

    try:
        response = requests.get(url)
        response.raise_for_status()
        
        # Parse CSV
        csv_data = StringIO(response.text)
        reader = csv.DictReader(csv_data)
        
        polls = []
        for row in reader:
            # We use Title as the Poll ID
            title = row.get("Title", "").strip()
            active_status = row.get("Active", "").strip()
            if not title:
                continue
                
            is_active = (active_status.lower() == 'active')
                
            poll = {
                "Poll ID": title,
                "Title": title,
                "IsActive": is_active,
                "Time Limit": row.get("Time Limit", ""),
                "Winning Option": row.get("Winning Option", ""),
                "Option 1": row.get("Option 1", ""),
                "Option 2": row.get("Option 2", ""),
                "Option 3": row.get("Option 3", ""),
                "Option 4": row.get("Option 4", ""),
                "Session Link": row.get("Session Link", ""),
                "Youtube Link": row.get("Youtube Link", "")
            }
            polls.append(poll)
            
        return polls
    except Exception as e:
        print(f"Error fetching Google Sheet: {e}")
        return get_mock_polls()

def get_mock_polls():
    """
    Returns mock poll data for development/testing when credentials aren't set.
    """
    return [
        {
            "Poll ID": "Who should be the next Kaziranga House Captain?",
            "Title": "Who should be the next Kaziranga House Captain?",
            "Option 1": "Alice Sharma",
            "Option 2": "Bob Singh",
            "Option 3": "Charlie Gupta",
            "Option 4": "",
            "Session Link": "https://meet.google.com/abc-defg-hij",
            "Youtube Link": "https://youtube.com/watch?v=mock"
        },
        {
            "Poll ID": "Which theme should we choose for the upcoming cultural fest?",
            "Title": "Which theme should we choose for the upcoming cultural fest?",
            "Option 1": "Retro 90s",
            "Option 2": "Cyberpunk 2077",
            "Option 3": "Traditional Indian",
            "Option 4": "Hollywood Glamour",
            "Session Link": "",
            "Youtube Link": "https://youtube.com/watch?v=old"
        }
    ]
