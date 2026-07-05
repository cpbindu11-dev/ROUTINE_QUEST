/**
 * RoutineQuest - Main Application Controller
 * Handles routing, initialization, and coordination between modules.
 */

window.RoutineQuest = window.RoutineQuest || {};

window.RoutineQuest.App = (() => {
  const PAGES = ['dashboard', 'routines', 'profile', 'settings'];
  let currentPage = 'dashboard';
  let dailyResetTimeout = null;
  let stepTrackerInterval = null;

  function init() {
    // Initialize data store first
    RoutineQuest.Store.init();

    // Apply saved theme immediately (before render to prevent flash)
    const settings = RoutineQuest.Store.getSettings();
    document.documentElement.setAttribute('data-theme', settings.theme || 'dark');

    // Initialize all other modules
    RoutineQuest.Settings.init();
    RoutineQuest.Routines.init();
    RoutineQuest.Alarm.init();
    RoutineQuest.Profile.init();

    // Setup navigation
    _setupNavigation();

    // Start automated footstep tracking
    _startStepTracking();

    // Request notification permission
    _requestNotificationPermission();

    // Render initial page
    navigateTo('dashboard');

    // Schedule daily reset
    _scheduleDailyReset();

    // Schedule reminders for today's routines
    RoutineQuest.Routines.scheduleReminders();
    RoutineQuest.Alarm.scheduleAlarms();

    // Listen for routine changes to re-render
    document.addEventListener('routineCompleted', () => {
      _renderCurrentPage();
    });

    document.addEventListener('routineChanged', () => {
      RoutineQuest.Routines.scheduleReminders();
      RoutineQuest.Alarm.scheduleAlarms();
      _renderCurrentPage();
    });

    document.addEventListener('timeFormatChanged', () => {
      _renderCurrentPage();
    });

    document.addEventListener('profileUpdated', () => {
      _renderCurrentPage();
    });

    document.addEventListener('dataImported', () => {
      RoutineQuest.Store.init();
      RoutineQuest.Settings.init();
      _renderCurrentPage();
      RoutineQuest.Routines.scheduleReminders();
      RoutineQuest.Alarm.scheduleAlarms();
    });

    // Ensure toast container exists
    if (!document.querySelector('.toast-container')) {
      const toastContainer = document.createElement('div');
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }

    // Show welcome toast on first launch
    if (RoutineQuest.Store.getProfile().totalCompleted === 0 &&
        RoutineQuest.Store.getRoutines().length === 0) {
      setTimeout(() => {
        RoutineQuest.Utils.showToast('Welcome to RoutineQuest! 🗡️ Start by adding your first routine.', 'info');
      }, 800);
    }

    console.log('🎮 RoutineQuest initialized!');
  }

  function navigateTo(page) {
    if (!PAGES.includes(page)) return;
    currentPage = page;

    // Update page visibility
    PAGES.forEach(p => {
      const el = document.getElementById(`page-${p}`);
      if (el) {
        el.classList.toggle('active', p === page);
      }
    });

    // Update nav items
    document.querySelectorAll('.nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.page === page);
    });

    // Render the page content
    _renderCurrentPage();

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function _renderCurrentPage() {
    switch (currentPage) {
      case 'dashboard':
        _renderDashboard();
        break;
      case 'routines':
        _renderRoutinesPage();
        break;
      case 'profile':
        RoutineQuest.Profile.render('page-profile-content');
        break;
      case 'settings':
        RoutineQuest.Settings.render('page-settings-content');
        break;
    }
  }

  function _renderDashboard() {
    const container = document.getElementById('page-dashboard-content');
    if (!container) return;

    const profile = RoutineQuest.Store.getProfile();
    const settings = RoutineQuest.Store.getSettings();
    const todaysRoutines = RoutineQuest.Store.getTodaysRoutines();
    const completedCount = todaysRoutines.filter(r =>
      RoutineQuest.Store.isRoutineCompletedToday(r.id)
    ).length;
    const totalCount = todaysRoutines.length;
    const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
    const xpProgress = RoutineQuest.Gamification.getXPProgress(profile.xp);
    const greeting = RoutineQuest.Utils.getGreeting();
    const today = RoutineQuest.Store.getTodayStr();
    const todaySteps = RoutineQuest.Store.getStepCount(today);

    container.innerHTML = `
      <div class="page-header">
        <div>
          <div class="greeting">${greeting}, ${profile.username}!</div>
          <h1>Dashboard</h1>
        </div>
        <div class="profile-mini" onclick="RoutineQuest.App.navigateTo('profile')" style="cursor:pointer">
          <div class="profile-avatar-mini">${profile.avatarEmoji}</div>
        </div>
      </div>

      <div class="dashboard-level card-glass">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
          <div>
            <span class="level-badge">Level ${xpProgress.currentLevel}</span>
          </div>
          <div style="font-size:var(--fs-sm);color:var(--text-secondary)">
            ${profile.xp - xpProgress.xpForCurrentLevel} / ${xpProgress.xpForNextLevel - xpProgress.xpForCurrentLevel} XP
          </div>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${xpProgress.progressPercent}%"></div>
        </div>
      </div>

      <div class="dashboard-stats">
        <div class="stat-card card">
          <div class="stat-value">${profile.currentStreak > 0 ? '<span class="streak-fire">🔥</span>' : '🔥'} ${profile.currentStreak}</div>
          <div class="stat-label">Day Streak</div>
        </div>
        <div class="stat-card card">
          <div class="stat-value">⚡ ${profile.xp}</div>
          <div class="stat-label">Total XP</div>
        </div>
        <div class="stat-card card">
          <div class="stat-value">🚶 <span id="dashboard-steps-val">${todaySteps.toLocaleString()}</span></div>
          <div class="stat-label">Steps Today</div>
        </div>
      </div>

      <div class="daily-progress card-glass">
        <div class="progress-label">
          <span>Today's Progress</span>
          <span>${completedCount}/${totalCount} ${progressPercent === 100 && totalCount > 0 ? '🎉' : ''}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" style="width:${progressPercent}%"></div>
        </div>
      </div>

      <div class="dashboard-routines-header">
        <h2>Today's Routines</h2>
        <button class="btn btn-sm btn-secondary" onclick="RoutineQuest.App.navigateTo('routines')">View All</button>
      </div>

      <div class="routine-list" id="dashboard-routine-list">
        <!-- Routines rendered here -->
      </div>
    `;

    // Render routine items
    RoutineQuest.Routines.renderDashboardRoutines('dashboard-routine-list');
  }

  function _renderRoutinesPage() {
    const container = document.getElementById('page-routines-content');
    if (!container) return;

    container.innerHTML = `
      <div class="page-header">
        <h1>My Routines</h1>
      </div>
      <div class="routine-list" id="all-routines-list">
        <!-- All routines rendered here -->
      </div>
    `;

    RoutineQuest.Routines.renderRoutinesList('all-routines-list');
  }

  function _setupNavigation() {
    document.querySelectorAll('.nav-item').forEach(item => {
      item.addEventListener('click', () => {
        const page = item.dataset.page;
        if (page) navigateTo(page);
      });
    });

    // FAB button
    const fab = document.getElementById('fab-add');
    if (fab) {
      fab.addEventListener('click', () => {
        RoutineQuest.Routines.showAddRoutineModal();
      });
    }
  }

  function _requestNotificationPermission() {
    if ('Notification' in window && Notification.permission === 'default') {
      // Delay the permission request to avoid being blocked
      setTimeout(() => {
        const settings = RoutineQuest.Store.getSettings();
        if (settings.notificationsEnabled) {
          Notification.requestPermission();
        }
      }, 3000);
    }
  }

  function _scheduleDailyReset() {
    // Calculate ms until midnight
    const now = new Date();
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const msUntilMidnight = midnight - now;

    if (dailyResetTimeout) clearTimeout(dailyResetTimeout);

    dailyResetTimeout = setTimeout(() => {
      // It's a new day — update streak and re-render
      RoutineQuest.Gamification.updateStreak();
      _renderCurrentPage();
      RoutineQuest.Routines.scheduleReminders();
      RoutineQuest.Alarm.scheduleAlarms();

      // Schedule next reset
      _scheduleDailyReset();
    }, msUntilMidnight + 1000); // +1s buffer
  }

  function _startStepTracking() {
    // 1. Live simulation (active tracker incrementing step count dynamically)
    if (stepTrackerInterval) clearInterval(stepTrackerInterval);
    stepTrackerInterval = setInterval(() => {
      const today = RoutineQuest.Store.getTodayStr();
      const currentSteps = RoutineQuest.Store.getStepCount(today);
      // Walks 1-4 steps every 4 seconds
      const added = Math.floor(Math.random() * 4) + 1;
      const newSteps = currentSteps + added;
      RoutineQuest.Store.setStepCount(today, newSteps);
      _updateLiveStepDisplays(newSteps);
    }, 4000);

    // 2. Real physical device accelerometer pedometer if available
    if (window.DeviceMotionEvent) {
      let threshold = 12.0; 
      let lastStepTime = 0;
      const minStepInterval = 350; // ms

      window.addEventListener('devicemotion', (event) => {
        const acc = event.accelerationIncludingGravity;
        if (!acc || acc.x === null) return;
        const magnitude = Math.sqrt(acc.x * acc.x + acc.y * acc.y + acc.z * acc.z);
        const now = Date.now();
        if (magnitude > threshold && (now - lastStepTime) > minStepInterval) {
          lastStepTime = now;
          const today = RoutineQuest.Store.getTodayStr();
          const currentSteps = RoutineQuest.Store.getStepCount(today);
          const newSteps = currentSteps + 1;
          RoutineQuest.Store.setStepCount(today, newSteps);
          _updateLiveStepDisplays(newSteps);
          RoutineQuest.Gamification.checkBadges();
        }
      });
    }
  }

  function _updateLiveStepDisplays(steps) {
    const formatted = steps.toLocaleString();
    
    // Update dashboard stat card
    const dashSteps = document.getElementById('dashboard-steps-val');
    if (dashSteps) {
      dashSteps.textContent = formatted;
    }
    
    // Update profile page display
    const profileDisplay = document.querySelector('.step-count-display');
    if (profileDisplay) {
      profileDisplay.textContent = formatted;
    }
  }

  return {
    init,
    navigateTo
  };
})();

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  RoutineQuest.App.init();
});
