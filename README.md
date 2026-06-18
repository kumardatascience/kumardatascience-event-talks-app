# BigQuery Release Notes Radar 📡

A modern, responsive Flask web application that fetches, parses, and displays Google Cloud BigQuery release notes. The app splits release entries into individual updates (Features, Announcements, Deprecations) and offers direct integration to customize and Tweet about specific updates using standard Twitter/X Web Intents.

## Features

- **Automated RSS/Atom Parser**: Real-time XML parsing and processing directly on the server to prevent CORS issues.
- **Granular Update Splitting**: Splits composite daily release notes into distinct update cards (Features, Announcements, Deprecated status, etc.) for granular reading.
- **Interactive Tweet Composer**: Click on any update card to open the tweet composer sidebar.
- **Smart Character Limits**: Computes character length based on Twitter/X standard rules (including the static 23-character allocation for links), automatically truncating descriptions to ensure they fit in 280 characters.
- **Live Search and Categories**: Filter by Feature, Announcement, Deprecation, or use keywords to scan the entire release log.
- **Premium Interface**:
  - Interstellar dark theme with backdrop glow blobs.
  - Glassmorphic card layouts and dynamic hover transition effects.
  - Interactive status tags.
  - Skeleton loading states.

## Installation & Setup

1. **Navigate to project directory**:
   ```bash
   cd bq-releases-notes
   ```

2. **Activate the virtual environment**:
   ```bash
   source venv/bin/activate
   ```

3. **Start the Flask server**:
   ```bash
   python3 app.py
   ```

4. **Access the application**:
   Open [http://localhost:5000](http://localhost:5000) in your web browser.

## Tech Stack

- **Backend**: Python, Flask, requests, feedparser, BeautifulSoup4
- **Frontend**: Vanilla HTML5, CSS3, ES6 Javascript
- **Fonts & Icons**: Inter & Outfit (Google Fonts), FontAwesome, Twitter/X Web Intent
