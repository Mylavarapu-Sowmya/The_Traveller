let currentUser = JSON.parse(localStorage.getItem('voyago_currentUser')) || null;

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initMobileMenu();
    initAuthFlow();
    initJournalForm();
    checkAuthStatus();
    renderJournalFeed();
    updateGalleryWithNewPhotos();
    loadCommunityHighlights();
});

/* ================= NAVIGATION & ROUTING ================= */
function initNavigation() {
    const navLinks = document.querySelectorAll('.nav-item');
    const loginBtn = document.getElementById('nav-login-btn');

    navLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const targetPage = link.getAttribute('data-target');
            
            if (targetPage === 'journal-page' && !currentUser) {
                alert('Please sign in to access your personal travel journal!');
                navigateToPage('auth-page');
                return;
            }
            navigateToPage(targetPage);
        });
    });

    loginBtn.addEventListener('click', () => {
        navigateToPage('auth-page');
    });

    window.navigateToPage = function(targetPage) {
        const pages = document.querySelectorAll('.page-view');
        const links = document.querySelectorAll('.nav-item');
        
        pages.forEach(p => p.classList.add('hidden'));
        const targetSection = document.getElementById(targetPage);
        if (targetSection) targetSection.classList.remove('hidden');

        links.forEach(item => {
            if (item.getAttribute('data-target') === targetPage) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });

        // Auto-close menu drawer when navigating on mobile views
        const navLinksList = document.getElementById('nav-links');
        if (navLinksList) navLinksList.classList.remove('show');
        
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };
}

function initMobileMenu() {
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const navLinks = document.getElementById('nav-links');
    
    if (mobileMenuBtn && navLinks) {
        mobileMenuBtn.addEventListener('click', () => {
            navLinks.classList.toggle('show');
        });
    }
}

/* ================= AUTH FLOW FROM CODEQUEST ================= */
function initAuthFlow() {
    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");
    const showLogin = document.getElementById("showLogin");
    const showSignup = document.getElementById("showSignup");
    const loginMessage = document.getElementById("loginMessage");
    const signupMessage = document.getElementById("signupMessage");
    const signupUsername = document.getElementById("signupUsername");
    const signupAvatar = document.getElementById("signupAvatar");
    const avatarPreview = document.getElementById("avatarPreview");

    // Tab Switching Buttons
    showLogin.addEventListener("click", () => {
        loginForm.classList.add("active");
        signupForm.classList.remove("active");
        showLogin.classList.add("active");
        showSignup.classList.remove("active");
        loginMessage.textContent = "";
        signupMessage.textContent = "";
    });

    showSignup.addEventListener("click", () => {
        signupForm.classList.add("active");
        loginForm.classList.remove("active");
        showSignup.classList.add("active");
        showLogin.classList.remove("active");
        loginMessage.textContent = "";
        signupMessage.textContent = "";
    });

    // CodeQuest Seed Dynamic Live Avatar Generation
    signupUsername.addEventListener("input", () => {
        const value = signupUsername.value.trim() || "Voyago";
        avatarPreview.src = `https://api.dicebear.com/7.x/adventurer/svg?seed=${encodeURIComponent(value)}`;
    });

    // Custom File Reader Upload Conversion
    signupAvatar.addEventListener("change", async () => {
        const file = signupAvatar.files[0];
        if (!file) return;
        const base64 = await fileToBase64(file);
        avatarPreview.src = base64;
    });

    // Registration Form logic
    signupForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        signupMessage.textContent = "";

        const username = signupUsername.value.trim();
        const email = document.getElementById("signupEmail").value.trim().toLowerCase();
        const password = document.getElementById("signupPassword").value.trim();
        
        let users = JSON.parse(localStorage.getItem('voyago_registered_users')) || [];
        if (users.some(u => u.email === email)) {
            signupMessage.style.color = "#ef4444";
            signupMessage.textContent = "User already exists with this email.";
            return;
        }

        const newUser = {
            id: Date.now(),
            username,
            email,
            password,
            avatar: avatarPreview.src
        };

        users.push(newUser);
        localStorage.setItem('voyago_registered_users', JSON.stringify(users));

        signupMessage.style.color = "#22c55e";
        signupMessage.textContent = "Signup successful. Please login.";
        signupForm.reset();
        avatarPreview.src = "https://api.dicebear.com/7.x/adventurer/svg?seed=Voyago";
        
        // Auto navigate to single log-in view block
        setTimeout(() => showLogin.click(), 1200);
    });

    // Access Authentication logic
    loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        loginMessage.textContent = "";

        const email = document.getElementById("loginEmail").value.trim().toLowerCase();
        const password = document.getElementById("loginPassword").value.trim();

        const users = JSON.parse(localStorage.getItem('voyago_registered_users')) || [];
        const foundUser = users.find(u => u.email === email && u.password === password);

        if (!foundUser) {
            loginMessage.style.color = "#ef4444";
            loginMessage.textContent = "Invalid email or password.";
            return;
        }

        currentUser = foundUser;
        localStorage.setItem('voyago_currentUser', JSON.stringify(currentUser));

        loginMessage.style.color = "#22c55e";
        loginMessage.textContent = "Login successful! Loading dashboard...";
        loginForm.reset();

        setTimeout(() => {
            checkAuthStatus();
            renderJournalFeed();
            navigateToPage('journal-page');
        }, 1000);
    });

    // Dynamic Navigation System Clear down 
    document.getElementById('nav-logout-btn').addEventListener('click', () => {
        currentUser = null;
        localStorage.removeItem('voyago_currentUser');
        checkAuthStatus();
        renderJournalFeed();
        navigateToPage('home-page');
    });
}

function checkAuthStatus() {
    const loginBtn = document.getElementById('nav-login-btn');
    const logoutBtn = document.getElementById('nav-logout-btn');
    const navAvatar = document.getElementById('navUserAvatar');

    if (currentUser) {
        loginBtn.style.display = 'none';
        logoutBtn.style.display = 'block';
        navAvatar.src = currentUser.avatar;
        navAvatar.style.display = 'block';
    } else {
        loginBtn.style.display = 'block';
        logoutBtn.style.display = 'none';
        navAvatar.style.display = 'none';
    }
}

/* ================= ORIGINAL JOURNALS & CONTENT DATA MANAGING ================= */
function initJournalForm() {
    const journalForm = document.getElementById('journal-form');
    if (!journalForm) return;

    journalForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!currentUser) return;

        const title = document.getElementById('journal-title').value;
        const date = document.getElementById('journal-date').value;
        const experience = document.getElementById('journal-exp').value;
        const imgFile = document.getElementById('journal-img').files[0];

        let base64Img = '';
        if (imgFile) {
            base64Img = await fileToBase64(imgFile);
        }

        const newStory = {
            id: Date.now(),
            userId: currentUser.id,
            ownerName: currentUser.username,
            title,
            date,
            experience,
            image: base64Img,
            likes: 0
        };

        let stories = JSON.parse(localStorage.getItem('diaryStories')) || [];
        stories.unshift(newStory);
        localStorage.setItem('diaryStories', JSON.stringify(stories));

        journalForm.reset();
        renderJournalFeed();
        loadCommunityHighlights();
        updateGalleryWithNewPhotos();
    });
}

function renderJournalFeed() {
    const feed = document.getElementById('stories-feed');
    if (!feed) return;

    const stories = JSON.parse(localStorage.getItem('diaryStories')) || [];
    const myStories = stories.filter(s => currentUser && s.userId === currentUser.id);

    if (myStories.length === 0) {
        feed.innerHTML = `<p class="muted-text" style="margin-top:20px;">No adventures logged yet. Submit an entry to begin your journal.</p>`;
        return;
    }

    feed.innerHTML = myStories.map(story => `
        <div class="glass-card story-card" style="position:relative; margin-top:20px;">
            <button class="delete-story" onclick="deleteStory(${story.id})">×</button>
            <h3>${escapeHTML(story.title)}</h3>
            <span class="small-info">Visited on: ${story.date}</span>
            ${story.image ? `<img src="${story.image}" class="story-img" alt="travel picture">` : ''}
            <p style="margin-top:10px;">${escapeHTML(story.experience)}</p>
        </div>
    `).join('');
}

window.deleteStory = function(id) {
    let stories = JSON.parse(localStorage.getItem('diaryStories')) || [];
    stories = stories.filter(s => s.id !== id);
    localStorage.setItem('diaryStories', JSON.stringify(stories));
    renderJournalFeed();
    loadCommunityHighlights();
    updateGalleryWithNewPhotos();
};

function updateGalleryWithNewPhotos() {
    const grid = document.getElementById('gallery-grid');
    if (!grid) return;
    
    // Initial content baseline
    let baseHTML = `
        <div class="gallery-item"><img src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=600&q=80" alt="Road trip"></div>
        <div class="gallery-item"><img src="https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=600&q=80" alt="Travel boat"></div>
        <div class="gallery-item"><img src="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=600&q=80" alt="Beach vacation"></div>
    `;

    const stories = JSON.parse(localStorage.getItem('diaryStories')) || [];
    stories.forEach(story => {
        if (story.image) {
            baseHTML += `<div class="gallery-item"><img src="${story.image}" alt="User upload"></div>`;
        }
    });
    grid.innerHTML = baseHTML;
}

function loadCommunityHighlights() {
    const communityWrapper = document.getElementById('community-wrapper');
    if (!communityWrapper) return;

    const stories = JSON.parse(localStorage.getItem('diaryStories')) || [];
    const latestStories = stories.slice(0, 3);

    let html = `
        <div class="glass-card community-card">
            <h3>Traveler Community</h3>
            <p>Fresh stories, shared inspiration, and a growing collection of global memories.</p>
        </div>
    `;

    if (latestStories.length === 0) {
        html += `
            <div class="glass-card community-card">
                <h3>No stories yet</h3>
                <p>The community feed will light up as users begin sharing adventures.</p>
            </div>
        `;
    } else {
        latestStories.forEach(story => {
            html += `
                <div class="glass-card community-card">
                    <h3>${escapeHTML(story.title)}</h3>
                    <p><strong>By:</strong> ${escapeHTML(story.ownerName || 'Explorer')}</p>
                    <p>${escapeHTML(story.experience.slice(0, 120))}${story.experience.length > 120 ? '...' : ''}</p>
                </div>
            `;
        });
    }
    communityWrapper.innerHTML = html;
}

/* ================= UTILITY OPERATIONS ================= */
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
        reader.readAsDataURL(file);
    });
}

function escapeHTML(str) {
    return String(str).replace(/[&<>'\"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag] || tag));
}