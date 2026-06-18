import os
import requests
import feedparser
from flask import Flask, jsonify, render_template, request
from bs4 import BeautifulSoup

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def parse_release_content(content_html):
    """
    Parses the Atom entry content HTML and splits it by headers (e.g. <h3>Feature</h3>).
    Returns a list of items, each containing type (header text), html content, and plain text.
    """
    if not content_html:
        return []

    soup = BeautifulSoup(content_html, 'html.parser')
    
    # Find all header tags that separate updates
    headers = soup.find_all(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
    if not headers:
        return [{
            'type': 'Update',
            'html': content_html,
            'text': soup.get_text(separator=' ').strip()
        }]
    
    items = []
    current_header = None
    current_content = []
    
    # Iterate through all top-level children of the HTML body
    for child in soup.children:
        if child.name in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
            # If we already accumulated some content under a previous header (or default), save it
            if current_header or current_content:
                header_name = current_header if current_header else 'Update'
                content_html_str = ''.join([str(x) for x in current_content]).strip()
                content_soup = BeautifulSoup(content_html_str, 'html.parser')
                content_text = content_soup.get_text(separator=' ').strip()
                
                # Clean up multiple whitespaces
                content_text = ' '.join(content_text.split())
                
                if content_html_str:
                    items.append({
                        'type': header_name,
                        'html': content_html_str,
                        'text': content_text
                    })
            current_header = child.get_text().strip()
            current_content = []
        else:
            current_content.append(child)
            
    # Save the last accumulated block
    if current_header or current_content:
        header_name = current_header if current_header else 'Update'
        content_html_str = ''.join([str(x) for x in current_content]).strip()
        content_soup = BeautifulSoup(content_html_str, 'html.parser')
        content_text = content_soup.get_text(separator=' ').strip()
        content_text = ' '.join(content_text.split())
        
        if content_html_str:
            items.append({
                'type': header_name,
                'html': content_html_str,
                'text': content_text
            })
        
    return items

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    
    try:
        # Fetch the feed
        # We can implement a simple in-memory cache if needed, but since we have a refresh button
        # and want real-time details, we fetch from the feed url directly.
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        response = requests.get(FEED_URL, headers=headers, timeout=10)
        response.raise_for_status()
        
        # Parse using feedparser
        feed = feedparser.parse(response.content)
        
        releases = []
        for entry in feed.entries:
            # Extract HTML content
            content_html = ""
            if 'content' in entry and len(entry.content) > 0:
                content_html = entry.content[0].value
            elif 'summary' in entry:
                content_html = entry.summary
                
            # Parse individual items (e.g. features, announcements) from the day's release content
            items = parse_release_content(content_html)
            
            # Format update date
            updated_date = entry.get('updated', '')
            
            releases.append({
                'id': entry.get('id', entry.get('link', '')),
                'title': entry.get('title', 'Release Note'),
                'updated': updated_date,
                'link': entry.get('link', ''),
                'items': items
            })
            
        return jsonify({
            'success': True,
            'feed_title': feed.feed.get('title', 'BigQuery Release Notes'),
            'updated': feed.feed.get('updated', ''),
            'releases': releases
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
