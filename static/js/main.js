function formatDateString(dateStr) {
    if (!dateStr) return "";
    try {
        const date = new Date(dateStr.replace(' ', 'T'));
        if (isNaN(date.getTime())) return dateStr;
        return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
    } catch (e) {
        return dateStr;
    }
}

document.addEventListener('DOMContentLoaded', () => {
    // Only run on polling page
    if (!document.getElementById('active-polls-container')) return;

    fetchPolls();
    
    // Auto-update results every 15 seconds
    setInterval(fetchLiveResults, 15000);

});

let state = {
    activePolls: []
};

async function fetchPolls() {
    try {
        const response = await fetch('/api/polls');
        const data = await response.json();
        
        // Reverse to show newest polls first
        if (data.active) data.active.reverse();
        if (data.previous) data.previous.reverse();
        if (data.all) data.all.reverse();
        
        state.activePolls = data.active;
        state.previousPolls = data.previous;
        state.allPolls = data.all;
        
        renderPollCards(state.activePolls, 'active-polls-container', false);
        renderPollCards(state.previousPolls, 'previous-polls-container', true);
        renderSidebarPolls();
        
    } catch (error) {
        console.error('Error fetching polls:', error);
        document.getElementById('active-polls-container').innerHTML = 
            `<div class="empty-state"><i class='bx bx-error-circle'></i><p>Failed to load polls. Please try again.</p></div>`;
    }
}

async function fetchLiveResults() {
    try {
        const response = await fetch('/api/polls');
        const data = await response.json();
        
        if (data.active) data.active.reverse();
        if (data.previous) data.previous.reverse();
        if (data.all) data.all.reverse();
        
        // Quick check if poll counts changed (new poll added/removed)
        if (data.active.length !== state.activePolls.length || data.previous.length !== state.previousPolls.length) {
            fetchPolls(); // Fallback to full re-render
            return;
        }
        
        state.activePolls = data.active;
        state.previousPolls = data.previous;
        state.allPolls = data.all;
        
        updateLiveResults(state.activePolls, 'active-polls-container');
        updateLiveResults(state.previousPolls, 'previous-polls-container');
        
    } catch (error) {
        console.error('Error fetching live polls:', error);
    }
}

function updateLiveResults(pollsArray, containerId) {
    const container = document.getElementById(containerId);
    if (!container || !pollsArray) return;
    
    pollsArray.forEach(poll => {
        // Find existing card
        const card = container.querySelector(`.poll-card[data-poll-id="${poll['Poll ID']}"]`);
        if (!card) return; // Wait for full re-render if missing
        
        const totalVotes = calculateTotalVotes(poll.results);
        const optionsContainer = card.querySelector('.poll-options');
        const buttons = optionsContainer.querySelectorAll('.poll-option-btn');
        
        let idx = 1;
        buttons.forEach(btn => {
            const votes = poll.results[idx] || 0;
            const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
            
            btn.querySelector('.result-bar-bg').style.width = `${(card.classList.contains('show-results')) ? percentage : 0}%`;
            btn.querySelector('.option-percent').textContent = `${percentage}%`;
            idx++;
        });
    });
}

function renderSidebarPolls() {
    const activeContainer = document.getElementById('sidebar-active-polls');
    const pastContainer = document.getElementById('sidebar-past-polls');
    
    if (activeContainer) activeContainer.innerHTML = '';
    if (pastContainer) pastContainer.innerHTML = '';
    
    if (state.activePolls && activeContainer) {
        if (state.activePolls.length === 0) {
            activeContainer.innerHTML = '<p class="sidebar-info">No active polls found.</p>';
        } else {
            state.activePolls.forEach(poll => {
                const div = document.createElement('div');
                div.className = `sidebar-poll-item active`;
                div.innerHTML = `
                    <i class='bx bx-radio-circle-marked'></i>
                    <span class="sidebar-poll-title">${poll.Title}</span>
                `;
                activeContainer.appendChild(div);
            });
        }
    }
    
    if (state.previousPolls && pastContainer) {
        if (state.previousPolls.length === 0) {
            pastContainer.innerHTML = '<p class="sidebar-info">No past polls found.</p>';
        } else {
            state.previousPolls.forEach(poll => {
                const div = document.createElement('div');
                div.className = `sidebar-poll-item deactivated`;
                div.innerHTML = `
                    <i class='bx bx-lock'></i>
                    <span class="sidebar-poll-title">${poll.Title}</span>
                `;
                pastContainer.appendChild(div);
            });
        }
    }
}

function renderPollCards(pollsArray, containerId, isPast) {
    const container = document.getElementById(containerId);
    if (!container) return;
    
    container.innerHTML = '';
    
    if (!pollsArray || pollsArray.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class='bx bx-calendar-x'></i>
                <h3>No ${isPast ? 'Past' : 'Active'} Polls</h3>
                <p>Check back later for new events and polls.</p>
            </div>`;
        return;
    }
    
    const template = document.getElementById('active-poll-template');
    
    pollsArray.forEach(poll => {
        const clone = template.content.cloneNode(true);
        const card = clone.querySelector('.poll-card');
        
        card.dataset.pollId = poll['Poll ID'];
        
        // Render Image
        const imgWrapper = clone.querySelector('.poll-card-image-wrapper');
        const img = clone.querySelector('.poll-card-image');
        if (poll['Image URL'] && poll['Image URL'].trim() !== '') {
            img.src = poll['Image URL'];
            if (img) img.style.display = 'block';
        } else {
            if (img) img.style.display = 'none';
        }

        // Render Top Media Link (YouTube link under image for past sessions)
        const topMediaContainer = clone.querySelector('.past-session-media-link');
        if (isPast && poll['Youtube Link'] && poll['Youtube Link'].trim() !== '') {
            topMediaContainer.innerHTML = `
                <a href="${poll['Youtube Link']}" target="_blank" class="youtube-recording-btn">
                    <i class='bx bxl-youtube'></i> Watch Recording
                </a>`;
            topMediaContainer.style.display = 'block';
        } else {
            topMediaContainer.style.display = 'none';
        }

        // Render Badge
        const badge = clone.querySelector('.poll-badge');
        if (isPast) {
            badge.textContent = 'RECORDED';
            badge.className = 'poll-badge badge-recorded';
        } else {
            badge.innerHTML = 'LIVE <span class="pulse-dot"></span>';
            badge.className = 'poll-badge badge-live';
        }

        // Render Speaker/Host Pill
        const speakerPill = clone.querySelector('.poll-speaker-pill');
        if (poll['Host'] && poll['Host'].trim() !== '') {
            speakerPill.querySelector('.speaker-name').textContent = poll['Host'];
            speakerPill.style.display = 'inline-flex';
        } else {
            speakerPill.style.display = 'none';
        }
        
        // user_voted_option contains '1', '2', '3', '4' or False
        const userVotedOption = poll.user_voted_option;
        // Past polls ALWAYS show results
        if (userVotedOption || isPast) {
            card.classList.add('show-results');
        }
        
        if (isPast) {
            card.classList.add('past-poll');
            // If they specified a winning option string, show a banner
            if (poll['Winning Option'] && poll['Winning Option'].trim() !== '') {
                 const winnerBanner = document.createElement('div');
                 winnerBanner.className = 'winner-banner';
                 winnerBanner.innerHTML = `<i class='bx bx-trophy'></i> Winner: ${poll['Winning Option']}`;
                 clone.querySelector('.poll-card-header').appendChild(winnerBanner);
            }
        } else if (poll['End Timestamp']) {
            const timerDiv = document.createElement('div');
            timerDiv.className = 'position-absolute end-0 d-flex align-items-center gap-2 bg-danger text-white px-3 py-1 rounded-pill small fw-bold shadow-sm z-3';
            timerDiv.style.top = '-0.75rem';
            timerDiv.innerHTML = `<i class='bx bx-time-five text-base' style="animation: pulse 2s infinite;"></i> Ends in: <span class="countdown-text font-monospace tracking-tight">Calculating...</span>`;
            card.appendChild(timerDiv);
            
            const endTime = poll['End Timestamp'];
            const textSpan = timerDiv.querySelector('.countdown-text');
            
            const timerInterval = setInterval(() => {
                const now = new Date().getTime();
                const distance = endTime - now;
                
                if (distance < 0) {
                    clearInterval(timerInterval);
                    textSpan.textContent = "Poll Ended";
                } else {
                    const days = Math.floor(distance / (1000 * 60 * 60 * 24));
                    const hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
                    const minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
                    const seconds = Math.floor((distance % (1000 * 60)) / 1000);
                    
                    let timeText = "";
                    if (days > 0) timeText += `${days}d `;
                    if (hours > 0 || days > 0) timeText += `${hours}h `;
                    timeText += `${minutes}m ${seconds}s`;
                    
                    textSpan.textContent = timeText;
                }
            }, 1000);
        }
        
        clone.querySelector('.poll-title').textContent = poll['Title'];
        
        // Setup options
        const optionsContainer = clone.querySelector('.poll-options');
        const totalVotes = calculateTotalVotes(poll.results);
        
        for (let i = 1; i <= 4; i++) {
            const optText = poll[`Option ${i}`];
            if (optText && optText.trim() !== "") {
                const votes = poll.results[i] || 0;
                const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
                
                const btn = document.createElement('button');
                btn.className = 'poll-option-btn';
                
                if (userVotedOption === String(i)) {
                    btn.classList.add('selected');
                }
                
                // Disable voting for past polls
                if (isPast) {
                    btn.disabled = true;
                }
                
                btn.innerHTML = `
                    <div class="result-bar-bg" style="width: ${(userVotedOption || isPast) ? percentage : 0}%"></div>
                    <span class="option-text"><i class='bx bx-check-circle option-check-icon'></i>${optText}</span>
                    <span class="option-percent">${percentage}%</span>
                `;
                
                if (!isPast) {
                    btn.onclick = () => handleVote(poll['Poll ID'], i, btn, optionsContainer);
                }
                optionsContainer.appendChild(btn);
            }
        }
        
        // Setup Links
        const actionsContainer = clone.querySelector('.poll-actions');
        
        // Share Button
        const shareBtn = document.createElement('button');
        shareBtn.className = 'btn btn-success d-flex align-items-center gap-2 fw-bold text-uppercase shadow-sm';
        shareBtn.innerHTML = `<i class='bx bx-share-alt text-base'></i> Share`;
        shareBtn.onclick = () => {
            const shareUrl = window.location.origin + '/polls';
            navigator.clipboard.writeText(shareUrl).then(() => {
                showToast('Link copied to clipboard!');
            }).catch(err => {
                console.error('Could not copy text: ', err);
            });
        };
        actionsContainer.appendChild(shareBtn);
        
        if (poll['Session Link'] && poll['Session Link'].trim() !== "") {
            actionsContainer.innerHTML += `
                <a href="${poll['Session Link']}" target="_blank" class="btn btn-primary d-flex align-items-center gap-2 fw-bold text-uppercase shadow-sm">
                    <i class='bx bx-video text-base'></i> Join Session
                </a>`;
        }
        if (!isPast && poll['Youtube Link'] && poll['Youtube Link'].trim() !== "") {
            actionsContainer.innerHTML += `
                <a href="${poll['Youtube Link']}" target="_blank" class="btn btn-danger d-flex align-items-center gap-2 fw-bold text-uppercase shadow-sm">
                    <i class='bx bxl-youtube text-base'></i> Watch Past Session
                </a>`;
        }
        
        container.appendChild(clone);
    });
}

async function handleVote(pollId, optionIndex, btnElement, optionsContainer) {
    const isUnvoting = btnElement.classList.contains('selected');
    const card = btnElement.closest('.poll-card');
    const allButtons = card.querySelectorAll('.poll-option-btn');
    
    // Disable temporarily while fetching
    allButtons.forEach(b => b.disabled = true);
    
    // Optimistic UI update
    if (isUnvoting) {
        btnElement.classList.remove('selected');
    } else {
        allButtons.forEach(b => b.classList.remove('selected'));
        btnElement.classList.add('selected');
    }
    
    try {
        const response = await fetch('/api/vote', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                poll_id: pollId,
                option: String(optionIndex)
            })
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            // Update results visually
            if (data.unvoted) {
                const isPast = card.classList.contains('past-poll');
                if (!isPast) {
                    card.classList.remove('show-results');
                }
                
                const totalVotes = calculateTotalVotes(data.results);
                let idx = 1;
                allButtons.forEach(b => {
                    const votes = data.results[idx] || 0;
                    const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
                    
                    b.querySelector('.result-bar-bg').style.width = '0%';
                    b.querySelector('.option-percent').textContent = `${percentage}%`;
                    idx++;
                    b.disabled = false;
                });
                
                showToast('Vote removed.');
            } else {
                card.classList.add('show-results');
                
                const totalVotes = calculateTotalVotes(data.results);
                let idx = 1;
                allButtons.forEach(b => {
                    const votes = data.results[idx] || 0;
                    const percentage = totalVotes === 0 ? 0 : Math.round((votes / totalVotes) * 100);
                    
                    b.querySelector('.result-bar-bg').style.width = `${percentage}%`;
                    b.querySelector('.option-percent').textContent = `${percentage}%`;
                    idx++;
                    b.disabled = false;
                });
                
                showToast('Vote recorded successfully!');
            }
        } else {
            showToast(data.error || 'Failed to record vote.');
            // Revert UI optimistic update
            if (isUnvoting) {
                btnElement.classList.add('selected');
            } else {
                btnElement.classList.remove('selected');
            }
            allButtons.forEach(b => b.disabled = false);
        }
    } catch (error) {
        console.error('Vote error:', error);
        showToast('Network error. Try again.');
        // Revert UI optimistic update
        if (isUnvoting) {
            btnElement.classList.add('selected');
        } else {
            btnElement.classList.remove('selected');
        }
        allButtons.forEach(b => b.disabled = false);
    }
}

function calculateTotalVotes(resultsMap) {
    if (!resultsMap) return 0;
    return Object.values(resultsMap).reduce((a, b) => a + parseInt(b), 0);
}

function showToast(message) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-message').textContent = message;
    
    toast.classList.remove('hidden');
    // Force reflow
    void toast.offsetWidth;
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 400); // Wait for transition
    }, 3000);
}

function togglePastPolls() {
    const container = document.getElementById('previous-polls-container');
    const chevron = document.getElementById('past-polls-chevron');
    if (!container) return;
    
    if (container.classList.contains('collapsed')) {
        container.classList.remove('collapsed');
        if (chevron) chevron.style.transform = 'rotate(-180deg)';
    } else {
        container.classList.add('collapsed');
        if (chevron) chevron.style.transform = 'rotate(0deg)';
    }
}
