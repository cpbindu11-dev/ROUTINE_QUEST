/**
 * RoutineQuest — Profile Module
 * Renders the profile page: avatar, XP bar, stats, step counter,
 * activity heatmap, and badges grid.
 */
window.RoutineQuest = window.RoutineQuest || {};

window.RoutineQuest.Profile = (() => {
  const Store = () => window.RoutineQuest.Store;
  const Utils = () => window.RoutineQuest.Utils;
  const Gamification = () => window.RoutineQuest.Gamification;

  const AVATAR_EMOJIS = [
    '🧙‍♂️','👨‍🚀','🦸‍♂️','🧑‍💻','👩‍🎨','🧑‍🔬','🥷','🦊','🐉','🌟',
    '💀','🤖','👽','🎅','🧝','🧛','🧜‍♀️','🦄','🐸','🦁',
  ];

  /* ------------------------------------------------------------------ */
  /*  Public API                                                        */
  /* ------------------------------------------------------------------ */

  function init() {
    // Listen for profile updates
    document.addEventListener('routineCompleted', () => {
      const container = document.getElementById('profile-page');
      if (container) render('profile-page');
    });
  }

  function render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const profile = Store().getProfile();
    const xpProgress = Gamification().getXPProgress();
    const allBadges = Gamification().getAllBadges();
    const unlockedBadgeIds = (profile.unlockedBadges || []);

    container.innerHTML = `
      ${_renderProfileHeader(profile, xpProgress)}
      ${_renderStatsGrid(profile)}
      ${_renderStepCounter(profile)}
      ${_renderActivityHeatmap()}
      ${_renderBadges(allBadges, unlockedBadgeIds)}
    `;

    _bindProfileEvents(container, profile);
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Profile Header                                         */
  /* ------------------------------------------------------------------ */

  function _getLevelTitle(level) {
    if (level <= 5) return 'Novice';
    if (level <= 10) return 'Apprentice';
    if (level <= 20) return 'Warrior';
    if (level <= 30) return 'Master';
    return 'Legend';
  }

  function _renderProfileHeader(profile, xpProgress) {
    const level = profile.level || 1;
    const title = _getLevelTitle(level);
    const xpPercent = xpProgress.xpForNextLevel > 0
      ? Math.min(100, Math.round((xpProgress.currentXP / xpProgress.xpForNextLevel) * 100))
      : 0;

    return `
    <div class="card card-glass profile-header-card">
      <div class="profile-avatar-wrap">
        <div class="profile-avatar" id="profile-avatar">${profile.avatar || '🧙‍♂️'}</div>
        <button class="btn-icon change-avatar-btn" id="change-avatar-btn" title="Change avatar">✏️</button>
      </div>
      <div class="profile-username" id="profile-username-display" title="Click to edit">
        ${profile.username || 'Adventurer'}
      </div>
      <input type="text" class="input profile-username-input" id="profile-username-input"
             value="${profile.username || 'Adventurer'}" maxlength="20"
             style="display:none;text-align:center;max-width:200px;margin:0 auto">
      <div class="profile-level">Level ${level} ${title}</div>
      <div class="xp-bar-wrap">
        <div class="xp-bar">
          <div class="xp-bar-fill" style="width:${xpPercent}%"></div>
        </div>
        <div class="xp-bar-label">${xpProgress.currentXP} / ${xpProgress.xpForNextLevel} XP</div>
      </div>
    </div>

    <!-- Avatar picker modal -->
    <div class="modal-overlay" id="avatar-picker-overlay">
      <div class="modal" style="max-width:340px">
        <div class="modal-header">
          <h2>Choose Avatar</h2>
          <button class="modal-close" id="avatar-picker-close">&times;</button>
        </div>
        <div class="emoji-selector" id="avatar-emoji-selector">
          ${AVATAR_EMOJIS.map(em => `<button type="button" class="emoji-option avatar-emoji-option" data-emoji="${em}">${em}</button>`).join('')}
        </div>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Stats Grid                                             */
  /* ------------------------------------------------------------------ */

  function _renderStatsGrid(profile) {
    const streak = profile.currentStreak || 0;
    const longestStreak = profile.longestStreak || 0;
    const totalCompleted = profile.totalCompleted || 0;
    const totalXP = profile.totalXP || 0;
    const fireClass = streak > 0 ? 'streak-fire' : '';

    return `
    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-icon ${fireClass}">🔥</div>
        <div class="stat-value">${streak}</div>
        <div class="stat-label">Current Streak</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">🏆</div>
        <div class="stat-value">${longestStreak}</div>
        <div class="stat-label">Longest Streak</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">✅</div>
        <div class="stat-value">${totalCompleted}</div>
        <div class="stat-label">Total Completed</div>
      </div>
      <div class="stat-card">
        <div class="stat-icon">⚡</div>
        <div class="stat-value">${totalXP}</div>
        <div class="stat-label">Total XP</div>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Step Counter                                           */
  /* ------------------------------------------------------------------ */

  function _renderStepCounter(profile) {
    const today = new Date().toISOString().slice(0, 10);
    const todaySteps = Store().getStepCount(today);

    // Build last 7 days list
    const DAY_NAMES_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const days = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().slice(0, 10);
      const steps = Store().getStepCount(dateStr);
      days.push({
        label: DAY_NAMES_FULL[d.getDay()],
        steps: steps,
        isToday: dateStr === today
      });
    }

    const STEP_GOAL = 10000;

    const historyHtml = days.map(d => {
      const percent = Math.min(100, Math.round((d.steps / STEP_GOAL) * 100));
      const todayClass = d.isToday ? 'step-row-today' : '';
      return `
        <div class="step-history-row ${todayClass}">
          <div class="step-history-info">
            <span class="step-history-day">${d.isToday ? 'Today' : d.label}</span>
            <span class="step-history-count">${d.steps.toLocaleString()} / 10,000 steps</span>
          </div>
          <div class="step-progress-mini">
            <div class="step-progress-fill" style="width:${percent}%"></div>
          </div>
        </div>`;
    }).join('');

    return `
    <div class="card card-glass step-counter-section">
      <h3 class="section-title">🚶 Daily Steps</h3>
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        <div class="step-count-display" style="font-size:2.5rem;font-weight:800;background:linear-gradient(135deg, var(--accent), var(--secondary));-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;">
          ${todaySteps.toLocaleString()}
        </div>
        <div class="live-tracker-badge">🟢 Live Tracking</div>
      </div>
      <div class="step-history-list">
        ${historyHtml}
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Activity Heatmap                                       */
  /* ------------------------------------------------------------------ */

  function _renderActivityHeatmap() {
    const WEEKS = 12;
    const today = new Date();

    // Calculate start date (12 weeks ago, aligned to Sunday/Monday)
    const startDate = new Date(today);
    startDate.setDate(today.getDate() - (WEEKS * 7) + 1);
    // Align to start of week (Sunday)
    startDate.setDate(startDate.getDate() - startDate.getDay());

    // Generate month labels
    const monthLabels = [];
    let lastMonth = -1;
    for (let w = 0; w < WEEKS; w++) {
      const d = new Date(startDate);
      d.setDate(d.getDate() + w * 7);
      const month = d.getMonth();
      if (month !== lastMonth) {
        monthLabels.push({ week: w, label: d.toLocaleString('default', { month: 'short' }) });
        lastMonth = month;
      }
    }

    // Day labels
    const dayLabels = ['', 'M', '', 'W', '', 'F', ''];

    // Generate cells: 7 rows x 12 cols
    let cellsHtml = '';
    for (let day = 0; day < 7; day++) {
      for (let week = 0; week < WEEKS; week++) {
        const cellDate = new Date(startDate);
        cellDate.setDate(cellDate.getDate() + week * 7 + day);

        // Don't render future dates
        if (cellDate > today) {
          cellsHtml += `<div class="heatmap-cell heatmap-empty"></div>`;
          continue;
        }

        const dateStr = cellDate.toISOString().slice(0, 10);
        const count = Store().getCompletionCountForDate
          ? Store().getCompletionCountForDate(dateStr)
          : 0;

        let levelClass = 'heatmap-level-0';
        if (count >= 7) levelClass = 'heatmap-level-4';
        else if (count >= 5) levelClass = 'heatmap-level-3';
        else if (count >= 3) levelClass = 'heatmap-level-2';
        else if (count >= 1) levelClass = 'heatmap-level-1';

        cellsHtml += `<div class="heatmap-cell ${levelClass}" title="${dateStr}: ${count} completed"></div>`;
      }
    }

    // Month labels row
    const monthLabelHtml = Array.from({ length: WEEKS }, (_, w) => {
      const match = monthLabels.find(m => m.week === w);
      return `<div class="heatmap-month-label">${match ? match.label : ''}</div>`;
    }).join('');

    return `
    <div class="card heatmap-section">
      <h3 class="section-title">📊 Activity</h3>
      <div class="heatmap-container">
        <div class="heatmap-day-labels">
          ${dayLabels.map(l => `<div class="heatmap-day-label">${l}</div>`).join('')}
        </div>
        <div class="heatmap-grid-wrap">
          <div class="heatmap-months">${monthLabelHtml}</div>
          <div class="heatmap-grid" style="grid-template-columns:repeat(${WEEKS},1fr);grid-template-rows:repeat(7,1fr)">
            ${cellsHtml}
          </div>
        </div>
      </div>
      <div class="heatmap-legend">
        <span class="heatmap-legend-label">Less</span>
        <div class="heatmap-cell heatmap-level-0"></div>
        <div class="heatmap-cell heatmap-level-1"></div>
        <div class="heatmap-cell heatmap-level-2"></div>
        <div class="heatmap-cell heatmap-level-3"></div>
        <div class="heatmap-cell heatmap-level-4"></div>
        <span class="heatmap-legend-label">More</span>
      </div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Badges                                                 */
  /* ------------------------------------------------------------------ */

  function _renderBadges(allBadges, unlockedBadgeIds) {
    const total = allBadges.length;
    const unlocked = unlockedBadgeIds.length;

    const badgesHtml = allBadges.map(badge => {
      const isUnlocked = unlockedBadgeIds.includes(badge.id);
      const lockedClass = isUnlocked ? 'unlocked' : 'locked';

      return `
        <div class="badge-item ${lockedClass}" data-badge-id="${badge.id}" data-badge-name="${badge.name}" data-badge-desc="${badge.description || ''}" title="${badge.name}">
          <div class="badge-icon">${isUnlocked ? (badge.icon || '🏅') : '🔒'}</div>
          <div class="badge-name">${badge.name}</div>
        </div>`;
    }).join('');

    return `
    <div class="card badges-section">
      <h3 class="section-title">🏅 Badges <span class="badge-count">${unlocked}/${total}</span></h3>
      <div class="badges-grid">${badgesHtml}</div>
    </div>`;
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Event Binding                                          */
  /* ------------------------------------------------------------------ */

  function _bindProfileEvents(container, profile) {
    // Username inline edit
    const usernameDisplay = container.querySelector('#profile-username-display');
    const usernameInput = container.querySelector('#profile-username-input');

    if (usernameDisplay && usernameInput) {
      usernameDisplay.addEventListener('click', () => {
        usernameDisplay.style.display = 'none';
        usernameInput.style.display = 'block';
        usernameInput.focus();
        usernameInput.select();
      });

      const saveUsername = () => {
        const newName = usernameInput.value.trim() || 'Adventurer';
        Store().updateProfile({ username: newName });
        usernameDisplay.textContent = newName;
        usernameDisplay.style.display = '';
        usernameInput.style.display = 'none';
        Utils().showToast('Username updated! ✨', 'success');
      };

      usernameInput.addEventListener('blur', saveUsername);
      usernameInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
          e.preventDefault();
          saveUsername();
        }
        if (e.key === 'Escape') {
          usernameInput.value = profile.username || 'Adventurer';
          usernameDisplay.style.display = '';
          usernameInput.style.display = 'none';
        }
      });
    }

    // Avatar picker
    const changeAvatarBtn = container.querySelector('#change-avatar-btn');
    const avatarOverlay = container.querySelector('#avatar-picker-overlay');
    const avatarClose = container.querySelector('#avatar-picker-close');

    if (changeAvatarBtn && avatarOverlay) {
      changeAvatarBtn.addEventListener('click', () => {
        avatarOverlay.classList.add('active');
      });

      if (avatarClose) {
        avatarClose.addEventListener('click', () => {
          avatarOverlay.classList.remove('active');
        });
      }

      avatarOverlay.addEventListener('click', e => {
        if (e.target === avatarOverlay) avatarOverlay.classList.remove('active');
      });

      container.querySelectorAll('.avatar-emoji-option').forEach(btn => {
        btn.addEventListener('click', function () {
          const emoji = this.dataset.emoji;
          Store().updateProfile({ avatar: emoji });
          container.querySelector('#profile-avatar').textContent = emoji;
          avatarOverlay.classList.remove('active');
          Utils().showToast('Avatar updated! 🎭', 'success');
        });
      });
    }

    // Step counter
    const stepBtn = container.querySelector('#step-update-btn');
    if (stepBtn) {
      stepBtn.addEventListener('click', () => {
        const input = container.querySelector('#step-input');
        const val = parseInt(input.value, 10);
        if (isNaN(val) || val < 0) {
          Utils().showToast('Please enter a valid number.', 'error');
          return;
        }
        const today = new Date().toISOString().slice(0, 10);
        const currentProfile = Store().getProfile();
        const stepHistory = currentProfile.stepHistory || {};
        stepHistory[today] = val;
        Store().updateProfile({ todaySteps: val, stepHistory });
        Utils().showToast(`Steps updated: ${val.toLocaleString()} 🚶`, 'success');
        render(container.id);
      });
    }

    // Badge click
    container.querySelectorAll('.badge-item.unlocked').forEach(el => {
      el.addEventListener('click', function () {
        const name = this.dataset.badgeName;
        const desc = this.dataset.badgeDesc;
        Utils().showToast(`${name}: ${desc}`, 'info');
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Module export                                                     */
  /* ------------------------------------------------------------------ */

  return {
    init,
    render,
  };
})();
