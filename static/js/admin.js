const ICONS = {
    edit: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>`,
    delete: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>`,
    lock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>`,
    unlock: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 9.9-1"></path></svg>`
};

let allPolls = [];
let filterQuery = '';
let filterStatus = 'all';

document.addEventListener('DOMContentLoaded', () => {
    // Dark mode logic
    const themeToggle = document.getElementById('theme-toggle');
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode');
        if (themeToggle) themeToggle.checked = true;
    }
    if (themeToggle) {
        themeToggle.addEventListener('change', (e) => {
            if (e.target.checked) {
                document.body.classList.add('dark-mode');
                localStorage.setItem('theme', 'dark');
            } else {
                document.body.classList.remove('dark-mode');
                localStorage.setItem('theme', 'light');
            }
        });
    }

    fetchPolls();
    
    document.getElementById('poll-form').addEventListener('submit', handleFormSubmit);

    document.getElementById('search-input').addEventListener('input', (e) => {
        filterQuery = e.target.value.toLowerCase();
        renderTable();
    });

    document.getElementById('status-filter').addEventListener('change', (e) => {
        filterStatus = e.target.value;
        renderTable();
    });
});

async function fetchPolls() {
    try {
        const response = await fetch('/api/polls');
        const data = await response.json();
        allPolls = data.all || [];
        renderTable();
    } catch (error) {
        console.error('Error fetching polls:', error);
        showToast('Error loading polls');
    }
}

function renderTable() {
    const tbody = document.getElementById('polls-table-body');
    tbody.innerHTML = '';
    
    const filteredPolls = allPolls.filter(poll => {
        const titleMatches = (poll.Title || '').toLowerCase().includes(filterQuery);
        const statusMatches = filterStatus === 'all' || 
            (filterStatus === 'active' && poll.IsActive) || 
            (filterStatus === 'inactive' && !poll.IsActive);
        return titleMatches && statusMatches;
    });

    if (filteredPolls.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center;">No polls found.</td></tr>';
        return;
    }
    
    filteredPolls.forEach(poll => {
        const tr = document.createElement('tr');
        
        const isActive = poll.IsActive;
        const statusBadge = isActive ? 
            `<span class="status-badge status-active">Active</span>` : 
            `<span class="status-badge status-past">Inactive</span>`;
            
        const results = poll.results || {};
        const totalVotes = Object.values(results).reduce((a, b) => a + parseInt(b || 0), 0);
        
        tr.innerHTML = `
            <td><strong>${poll.Title || 'Untitled'}</strong></td>
            <td>${statusBadge}</td>
            <td>${poll['End Time'] || 'N/A'}</td>
            <td>${totalVotes}</td>
            <td>
                <button class="action-btn" onclick="editPoll('${poll['Poll ID']}')" title="Edit">${ICONS.edit}</button>
                <button class="action-btn" onclick="toggleStatus('${poll['Poll ID']}', ${!isActive})" title="${isActive ? 'Deactivate' : 'Activate'}">${isActive ? ICONS.lock : ICONS.unlock}</button>
                <button class="action-btn delete" onclick="deletePoll('${poll['Poll ID']}')" title="Delete">${ICONS.delete}</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function openModal() {
    document.getElementById('poll_id').value = '';
    document.getElementById('poll-form').reset();
    document.getElementById('modal-title').textContent = 'Create Poll';
    document.getElementById('poll-modal').classList.add('show');
}

function closeModal() {
    document.getElementById('poll-modal').classList.remove('show');
}

function editPoll(pollId) {
    const poll = allPolls.find(p => p['Poll ID'] === pollId);
    if (!poll) return;
    
    document.getElementById('poll_id').value = pollId;
    document.getElementById('title').value = poll.Title || '';
    document.getElementById('is_active').value = poll.IsActive ? 'true' : 'false';
    
    let endTimeVal = poll['End Time'] || '';
    if (endTimeVal) {
        endTimeVal = endTimeVal.replace(' ', 'T');
        if (endTimeVal.length > 16) {
            endTimeVal = endTimeVal.substring(0, 16);
        }
    }
    document.getElementById('end_time').value = endTimeVal;
    
    document.getElementById('winning_option').value = poll['Winning Option'] || '';
    
    document.getElementById('opt1').value = poll['Option 1'] || '';
    document.getElementById('opt2').value = poll['Option 2'] || '';
    document.getElementById('opt3').value = poll['Option 3'] || '';
    document.getElementById('opt4').value = poll['Option 4'] || '';
    
    document.getElementById('session_link').value = poll['Session Link'] || '';
    document.getElementById('youtube_link').value = poll['Youtube Link'] || '';
    document.getElementById('image_url').value = poll['Image URL'] || '';
    document.getElementById('host').value = poll['Host'] || '';
    
    document.getElementById('modal-title').textContent = 'Edit Poll';
    document.getElementById('poll-modal').classList.add('show');
}

async function handleFormSubmit(e) {
    e.preventDefault();
    
    const saveBtn = document.getElementById('save-btn');
    const originalContent = saveBtn.innerHTML;
    
    saveBtn.disabled = true;
    saveBtn.innerHTML = 'Saving...';
    
    const pollId = document.getElementById('poll_id').value;
    const isEdit = !!pollId;
    
    const data = {
        "Title": document.getElementById('title').value,
        "IsActive": document.getElementById('is_active').value === 'true',
        "End Time": document.getElementById('end_time').value,
        "Winning Option": document.getElementById('winning_option').value,
        "Option 1": document.getElementById('opt1').value,
        "Option 2": document.getElementById('opt2').value,
        "Option 3": document.getElementById('opt3').value,
        "Option 4": document.getElementById('opt4').value,
        "Session Link": document.getElementById('session_link').value,
        "Youtube Link": document.getElementById('youtube_link').value,
        "Image URL": document.getElementById('image_url').value,
        "Host": document.getElementById('host').value
    };
    
    const url = isEdit ? `/api/admin/polls/${pollId}` : '/api/admin/polls';
    const method = isEdit ? 'PUT' : 'POST';
    
    try {
        const response = await fetch(url, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            showToast('Poll saved successfully!');
            closeModal();
            fetchPolls();
        } else {
            showToast('Error saving poll');
        }
    } catch (error) {
        console.error('Error:', error);
        showToast('Network error');
    } finally {
        saveBtn.disabled = false;
        saveBtn.innerHTML = originalContent;
    }
}

async function toggleStatus(pollId, newStatus) {
    const poll = allPolls.find(p => p['Poll ID'] === pollId);
    if (!poll) return;
    
    const data = { ...poll, IsActive: newStatus };
    delete data['Poll ID'];
    delete data.results;
    delete data['End Timestamp'];
    delete data.user_voted_option;
    
    try {
        const response = await fetch(`/api/admin/polls/${pollId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            showToast(`Poll ${newStatus ? 'activated' : 'deactivated'}`);
            fetchPolls();
        }
    } catch (e) {
        showToast('Error toggling status');
    }
}

let pollToDelete = null;

function deletePoll(pollId) {
    pollToDelete = pollId;
    document.getElementById('delete-confirm-modal').classList.add('show');
}

function closeDeleteModal() {
    pollToDelete = null;
    document.getElementById('delete-confirm-modal').classList.remove('show');
}

document.getElementById('confirm-delete-btn').addEventListener('click', async () => {
    if (!pollToDelete) return;
    
    const pollId = pollToDelete;
    const btn = document.getElementById('confirm-delete-btn');
    const originalText = btn.innerHTML;
    
    btn.disabled = true;
    btn.innerHTML = 'Deleting...';
    
    try {
        const response = await fetch(`/api/admin/polls/${pollId}`, {
            method: 'DELETE'
        });
        
        if (response.ok) {
            showToast('Poll deleted');
            fetchPolls();
        } else {
            showToast('Error deleting poll');
        }
    } catch (e) {
        showToast('Error deleting poll');
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
        closeDeleteModal();
    }
});

function showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-message').textContent = message;
    
    toast.classList.remove('hidden');
    void toast.offsetWidth;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 400);
    }, 3000);
}
