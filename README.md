# Kaziranga House Polling Website

A modern, fast, and responsive polling application built for Kaziranga House.

## Features
- **Dynamic Polling**: Fetches poll questions directly from a live Google Sheet CSV.
- **Vote Changing**: Users can select an option and change their mind later.
- **Real-Time Data**: Uses Firebase Realtime Database to securely store and tally votes.
- **Security**: Utilizes Flask sessions to keep track of user votes and prevent spam.
- **Premium Design**: Styled with a completely custom Vanilla CSS setup (no heavy frameworks) featuring glassmorphism, fluid animations, and custom Kaziranga branding.

## Architecture & How it Works

1. **Frontend**: HTML5, CSS3, and Vanilla JavaScript.
   - The UI communicates asynchronously with the Flask backend via `fetch` API calls.
   - When the page loads, `GET /api/polls` fetches the polls and injects them into the DOM.
   - When a user votes, `POST /api/vote` sends the choice to the server. If the user changes their vote, the backend automatically decrements their old vote and increments the new one.

2. **Backend**: Python 3 with Flask.
   - Serves the frontend templates.
   - **Google Sheets Integration**: Pulls data from a published CSV link using the `requests` library. This is lightweight and requires no OAuth setup.
   - **Firebase Integration**: Uses `firebase-admin` to securely increment/decrement vote tallies in a Realtime Database. 

3. **Storage**:
   - Polling Questions: Google Sheets.
   - Voting Results: Firebase Realtime DB.

## Local Setup

### 1. Prerequisites
- Python 3.10+
- `pip`

### 2. Installation
Clone the repository, then install dependencies:
```bash
pip install -r requirements.txt
```

### 3. Environment Variables
Create a `.env` file in the root directory:
```dotenv
FLASK_SECRET_KEY=your_secret_key_here
GOOGLE_SHEET_CSV_URL=https://docs.google.com/spreadsheets/d/e/.../pub?output=csv
FIREBASE_CREDENTIALS_PATH=firebase_credentials.json
FIREBASE_DB_URL=https://your-firebase-project.firebaseio.com/
USE_MOCK_DATA=true
```
*(Note: If `USE_MOCK_DATA=true`, the app will function without internet or real credentials for rapid UI development).*

### 4. Running the App
```bash
python app.py
```
Open `http://localhost:5000` in your browser.

## Deployment

The project is configured for easy deployment on platforms like Render or Heroku.
- A `Procfile` is included.
- `gunicorn` is in `requirements.txt`.
- Set your Environment Variables in your hosting dashboard and simply push your code.

## Updating Google Sheets
To add a new poll, simply add a row to your Google Sheet with the following headers:
`Title`, `Option 1`, `Option 2`, `Option 3`, `Option 4`, `Session Link`, `Youtube Link`.
*(Option 3, Option 4, Session Link, and Youtube Link can be left blank).*
"# Kaziranga-Poll" 
