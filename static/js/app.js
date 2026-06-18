// State Management
let appState = {
    releases: [],
    selectedItem: null,
    searchTerm: '',
    activeFilter: 'all',
    lastUpdated: null
};

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = document.getElementById('refresh-icon');
const lastUpdatedTime = document.getElementById('last-updated-time');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const typeFilters = document.getElementById('type-filters');
const releasesFeed = document.getElementById('releases-feed');
const skeletonLoader = document.getElementById('skeleton-loader');
const emptyState = document.getElementById('empty-state');
const errorState = document.getElementById('error-state');
const errorMsg = document.getElementById('error-msg');
const retryBtn = document.getElementById('retry-btn');
const themeToggle = document.getElementById('theme-toggle');
const themeIcon = document.getElementById('theme-icon');
const exportCsvBtn = document.getElementById('export-csv-btn');

// Tweet Drawer Elements
const feedLayout = document.querySelector('.feed-layout');
const tweetDrawer = document.getElementById('tweet-drawer');
const closeDrawerBtn = document.getElementById('close-drawer');
const previewDate = document.getElementById('preview-date');
const previewBadge = document.getElementById('preview-badge');
const previewText = document.getElementById('preview-text');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const optIncludeLink = document.getElementById('opt-include-link');
const optIncludeHashtags = document.getElementById('opt-include-hashtags');
const tweetBtn = document.getElementById('tweet-btn');
const selectionBanner = document.getElementById('selection-banner');

// ==========================================================================
// Initialization & Event Listeners
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    fetchReleases();
    setupEventListeners();
    
    // Show instruction banner initially
    setTimeout(() => {
        if (!appState.selectedItem) {
            selectionBanner.classList.add('visible');
        }
    }, 1500);
});

function setupEventListeners() {
    // Refresh buttons
    refreshBtn.addEventListener('click', () => fetchReleases(true));
    retryBtn.addEventListener('click', () => fetchReleases(true));

    // Theme Toggle
    themeToggle.addEventListener('click', toggleTheme);

    // Export CSV
    exportCsvBtn.addEventListener('click', exportToCSV);

    // Search input
    searchInput.addEventListener('input', (e) => {
        appState.searchTerm = e.target.value.toLowerCase().strip();
        clearSearchBtn.style.display = appState.searchTerm ? 'block' : 'none';
        renderFeed();
    });

    // Clear search
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        appState.searchTerm = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        renderFeed();
    });

    // Filter tabs
    typeFilters.addEventListener('click', (e) => {
        const tab = e.target.closest('.filter-tab');
        if (!tab) return;

        // Update active class
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');

        // Update state & re-render
        appState.activeFilter = tab.dataset.type;
        renderFeed();
    });

    // Close Tweet Drawer
    closeDrawerBtn.addEventListener('click', deselectUpdate);

    // Live Tweet Formatting updates
    optIncludeLink.addEventListener('change', generateTweetText);
    optIncludeHashtags.addEventListener('change', generateTweetText);
    tweetTextarea.addEventListener('input', updateCharCount);

    // Tweet Trigger
    tweetBtn.addEventListener('click', handleTweetSubmit);

    // Delegated clipboard Copy handler for cards
    releasesFeed.addEventListener('click', handleCardCopy);
}

// Helper: safe string stripping
String.prototype.strip = function() {
    return this.replace(/^\s+|\s+$/g, '');
};

// ==========================================================================
// Theme (Light/Dark) Controller
// ==========================================================================
function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);
}

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
}

function updateThemeIcon(theme) {
    if (theme === 'light') {
        themeIcon.className = 'fa-solid fa-sun';
        themeToggle.title = 'Switch to Dark Theme';
    } else {
        themeIcon.className = 'fa-solid fa-moon';
        themeToggle.title = 'Switch to Light Theme';
    }
}

// ==========================================================================
// Fetching Data from Flask API
// ==========================================================================
async function fetchReleases(forceRefresh = false) {
    showLoading(true);
    deselectUpdate();
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.success) {
            appState.releases = data.releases;
            appState.lastUpdated = new Date();
            
            // Format feed updated time
            if (data.updated) {
                lastUpdatedTime.textContent = `Feed Updated: ${formatFeedUpdatedTime(data.updated)}`;
            } else {
                lastUpdatedTime.textContent = `Last Sync: ${new Date().toLocaleTimeString()}`;
            }
            
            showLoading(false);
            renderFeed();
        } else {
            throw new Error(data.error || 'Failed to fetch release notes.');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showLoading(false);
        showError(error.message);
    }
}

function showLoading(isLoading) {
    if (isLoading) {
        skeletonLoader.style.display = 'flex';
        releasesFeed.style.display = 'none';
        emptyState.style.display = 'none';
        errorState.style.display = 'none';
        refreshIcon.classList.add('spin');
        refreshBtn.disabled = true;
    } else {
        skeletonLoader.style.display = 'none';
        releasesFeed.style.display = 'flex';
        refreshIcon.classList.remove('spin');
        refreshBtn.disabled = false;
    }
}

function showError(msg) {
    skeletonLoader.style.display = 'none';
    releasesFeed.style.display = 'none';
    emptyState.style.display = 'none';
    errorState.style.display = 'block';
    errorMsg.textContent = msg;
}

function formatFeedUpdatedTime(isoStr) {
    try {
        const d = new Date(isoStr);
        return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        return isoStr;
    }
}

// ==========================================================================
// Filter and Render Feed
// ==========================================================================
function renderFeed() {
    releasesFeed.innerHTML = '';
    let renderedGroups = 0;
    
    appState.releases.forEach(release => {
        // Filter items within this release date entry
        const filteredItems = release.items.filter(item => {
            // 1. Filter by keyword search
            const matchesSearch = 
                release.title.toLowerCase().includes(appState.searchTerm) ||
                item.type.toLowerCase().includes(appState.searchTerm) ||
                item.text.toLowerCase().includes(appState.searchTerm);
                
            if (!matchesSearch) return false;
            
            // 2. Filter by Category
            const itemTypeClean = cleanType(item.type);
            if (appState.activeFilter === 'all') return true;
            if (appState.activeFilter === 'other') {
                return !['feature', 'announcement', 'deprecated'].includes(itemTypeClean);
            }
            return itemTypeClean === appState.activeFilter;
        });

        // Only render the day group if it has matching items
        if (filteredItems.length > 0) {
            renderedGroups++;
            const dayGroupElement = createDayGroupElement(release, filteredItems);
            releasesFeed.appendChild(dayGroupElement);
        }
    });

    if (renderedGroups === 0) {
        emptyState.style.display = 'block';
        releasesFeed.style.display = 'none';
    } else {
        emptyState.style.display = 'none';
        releasesFeed.style.display = 'flex';
    }
}

function cleanType(typeStr) {
    const t = typeStr.toLowerCase();
    if (t.includes('feature')) return 'feature';
    if (t.includes('announcement')) return 'announcement';
    if (t.includes('deprecated') || t.includes('deprecation')) return 'deprecated';
    return 'other';
}

function createDayGroupElement(release, items) {
    const groupDiv = document.createElement('div');
    groupDiv.className = 'day-group';
    
    // Header
    const headerDiv = document.createElement('div');
    headerDiv.className = 'day-header';
    headerDiv.innerHTML = `
        <h2 class="day-title"><i class="fa-solid fa-calendar-day"></i> ${release.title}</h2>
        ${release.link ? `<a href="${release.link}" target="_blank" class="day-link">Official Doc <i class="fa-solid fa-arrow-up-right-from-square"></i></a>` : ''}
    `;
    groupDiv.appendChild(headerDiv);
    
    // Items
    items.forEach((item, index) => {
        const itemDiv = document.createElement('div');
        const typeClean = cleanType(item.type);
        itemDiv.className = 'update-card';
        itemDiv.setAttribute('data-type-clean', typeClean);
        
        // Generate unique item ID
        const itemId = `${release.id}_item_${index}`;
        itemDiv.id = itemId;
        
        // If this item is currently selected in app state, apply class
        if (appState.selectedItem && appState.selectedItem.itemId === itemId) {
            itemDiv.classList.add('selected');
        }

        itemDiv.innerHTML = `
            <div class="card-top">
                <span class="badge badge-${typeClean}">${item.type}</span>
                <div class="card-actions">
                    <button class="card-action-btn copy-card-btn" title="Copy text to clipboard" 
                        data-text="${encodeURIComponent(item.text)}" 
                        data-date="${encodeURIComponent(release.title)}" 
                        data-type="${encodeURIComponent(item.type)}" 
                        data-link="${encodeURIComponent(release.link)}">
                        <i class="fa-regular fa-copy"></i>
                    </button>
                    <button class="card-action-btn tweet-select-btn" title="Select to Tweet">
                        <i class="fa-brands fa-x-twitter"></i>
                    </button>
                </div>
            </div>
            <div class="card-content">
                ${item.html}
            </div>
        `;
        
        // Select Card Listener
        itemDiv.addEventListener('click', (e) => {
            // Ignore if clicked on links inside the card (so links remain clickable)
            if (e.target.tagName === 'A') return;
            
            // Ignore if clicked on copy button or its nested icon
            if (e.target.closest('.copy-card-btn')) return;
            
            selectUpdate(itemId, release.title, release.link, item);
        });
        
        groupDiv.appendChild(itemDiv);
    });
    
    return groupDiv;
}

// ==========================================================================
// Selection & Tweet Composer Logic
// ==========================================================================
function selectUpdate(itemId, date, link, item) {
    // If clicking same selected card, deselect it
    if (appState.selectedItem && appState.selectedItem.itemId === itemId) {
        deselectUpdate();
        return;
    }
    
    // Remove selected class from any active selection
    document.querySelectorAll('.update-card').forEach(card => card.classList.remove('selected'));
    
    // Add selected class to new card
    const cardEl = document.getElementById(itemId);
    if (cardEl) cardEl.classList.add('selected');
    
    // Update State
    appState.selectedItem = {
        itemId,
        date,
        link,
        type: item.type,
        text: item.text,
        html: item.html
    };
    
    // Open Tweet Drawer
    feedLayout.classList.add('drawer-open');
    tweetDrawer.classList.add('active');
    selectionBanner.classList.remove('visible');
    
    // Render preview
    previewDate.textContent = date;
    const typeClean = cleanType(item.type);
    previewBadge.className = `badge badge-${typeClean}`;
    previewBadge.textContent = item.type;
    previewText.textContent = item.text;
    
    // Autofocus / Autogenerate tweet
    generateTweetText();
    tweetTextarea.focus();
}

function deselectUpdate() {
    appState.selectedItem = null;
    document.querySelectorAll('.update-card').forEach(card => card.classList.remove('selected'));
    
    // Hide Drawer
    feedLayout.classList.remove('drawer-open');
    tweetDrawer.classList.remove('active');
}

// Auto-formatter respecting 280 character limit on Twitter
function generateTweetText() {
    if (!appState.selectedItem) return;
    
    const { date, type, text, link } = appState.selectedItem;
    
    // Build parts of the tweet
    const prefix = `📢 BigQuery ${type} (${date}):\n"`;
    const suffix = `"\n`;
    
    // Twitter link replacement length (t.co standard is 23 characters)
    const urlLength = 23;
    
    let linkPart = '';
    if (optIncludeLink.checked && link) {
        linkPart = `\n🔗 Link: ${link}`; // Actually Twitter will replace the URL with a 23-char link.
    }
    
    let hashtagsPart = '';
    if (optIncludeHashtags.checked) {
        hashtagsPart = `\n\n#BigQuery #GCP #Cloud`;
    }
    
    // Calculate exact length budget
    // We start with total 280 characters
    let budget = 280;
    
    // Subtract prefix, suffix, and static parts length
    budget -= prefix.length;
    budget -= suffix.length;
    
    if (optIncludeLink.checked && link) {
        // We use 23 chars for the link URL and count the static part "\n🔗 Link: " which is 10 chars
        budget -= (10 + urlLength);
    }
    
    if (optIncludeHashtags.checked) {
        budget -= hashtagsPart.length;
    }
    
    // Truncate text to fit the remaining budget
    let formattedText = text;
    if (formattedText.length > budget) {
        // Need to truncate and append "..."
        formattedText = formattedText.substring(0, budget - 3) + '...';
    }
    
    // Now assemble the actual text to display in textarea (using the real URL so user can see it)
    const linkStr = (optIncludeLink.checked && link) ? `\n🔗 Link: ${link}` : '';
    const assembledTweet = `${prefix}${formattedText}${suffix}${linkStr}${hashtagsPart}`;
    
    tweetTextarea.value = assembledTweet;
    updateCharCount();
}

function updateCharCount() {
    const text = tweetTextarea.value;
    
    // Calculate character count correcting for Twitter's 23-character URL shortening rule
    let calculatedLen = text.length;
    
    if (appState.selectedItem && appState.selectedItem.link) {
        const rawLink = appState.selectedItem.link;
        if (text.includes(rawLink)) {
            // Replace the real link length with 23 to compute the correct character length for X
            calculatedLen = text.length - rawLink.length + 23;
        }
    }
    
    charCounter.textContent = `${calculatedLen} / 280`;
    
    // Add warning/danger styling classes
    charCounter.classList.remove('warning', 'danger');
    if (calculatedLen > 280) {
        charCounter.classList.add('danger');
        tweetBtn.disabled = true;
    } else if (calculatedLen > 255) {
        charCounter.classList.add('warning');
        tweetBtn.disabled = false;
    } else {
        tweetBtn.disabled = false;
    }
}

// ==========================================================================
// Copy to Clipboard Utility
// ==========================================================================
function handleCardCopy(e) {
    const copyBtn = e.target.closest('.copy-card-btn');
    if (!copyBtn) return;
    
    // Stop event propagation so card selection doesn't trigger
    e.stopPropagation();
    
    const text = decodeURIComponent(copyBtn.dataset.text);
    const date = decodeURIComponent(copyBtn.dataset.date);
    const type = decodeURIComponent(copyBtn.dataset.type);
    const link = decodeURIComponent(copyBtn.dataset.link);
    
    const formattedCopyText = `📢 BigQuery ${type} (${date}):\n"${text}"\n\nLink: ${link}`;
    
    navigator.clipboard.writeText(formattedCopyText).then(() => {
        // Visual feedback
        const icon = copyBtn.querySelector('i');
        copyBtn.classList.add('copied');
        icon.className = 'fa-solid fa-check';
        
        setTimeout(() => {
            copyBtn.classList.remove('copied');
            icon.className = 'fa-regular fa-copy';
        }, 2000);
    }).catch(err => {
        console.error('Failed to copy text: ', err);
    });
}

// ==========================================================================
// Export to CSV Utility
// ==========================================================================
function exportToCSV() {
    const dataToExport = [];
    
    appState.releases.forEach(release => {
        release.items.forEach(item => {
            // Apply current search terms
            const matchesSearch = 
                release.title.toLowerCase().includes(appState.searchTerm) ||
                item.type.toLowerCase().includes(appState.searchTerm) ||
                item.text.toLowerCase().includes(appState.searchTerm);
                
            if (!matchesSearch) return;
            
            // Apply category filter
            const itemTypeClean = cleanType(item.type);
            let matchesFilter = false;
            
            if (appState.activeFilter === 'all') {
                matchesFilter = true;
            } else if (appState.activeFilter === 'other') {
                matchesFilter = !['feature', 'announcement', 'deprecated'].includes(itemTypeClean);
            } else {
                matchesFilter = (itemTypeClean === appState.activeFilter);
            }
            
            if (matchesFilter) {
                dataToExport.push({
                    date: release.title,
                    type: item.type,
                    description: item.text,
                    link: release.link
                });
            }
        });
    });
    
    if (dataToExport.length === 0) {
        alert('No data available to export with the current filter.');
        return;
    }
    
    // Build CSV content
    const headers = ['Date', 'Type', 'Description', 'Link'];
    const csvRows = [headers.join(',')];
    
    dataToExport.forEach(row => {
        const values = [
            escapeCSVValue(row.date),
            escapeCSVValue(row.type),
            escapeCSVValue(row.description),
            escapeCSVValue(row.link)
        ];
        csvRows.push(values.join(','));
    });
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const dateStr = new Date().toISOString().split('T')[0];
    link.setAttribute('download', `bigquery_release_notes_${dateStr}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function escapeCSVValue(val) {
    if (val === undefined || val === null) return '';
    let formatted = val.toString().replace(/"/g, '""'); // Escape double quotes
    if (formatted.includes(',') || formatted.includes('"') || formatted.includes('\n')) {
        formatted = `"${formatted}"`;
    }
    return formatted;
}

// ==========================================================================
// Handle Tweet Intent
// ==========================================================================
function handleTweetSubmit() {
    if (!tweetTextarea.value || tweetBtn.disabled) return;
    
    const tweetText = tweetTextarea.value;
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(tweetText)}`;
    
    window.open(twitterUrl, '_blank');
}
