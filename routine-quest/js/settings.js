/**
 * RoutineQuest — Settings Module
 * Renders settings page: appearance, preferences, profile,
 * data management, and about section.
 */
window.RoutineQuest = window.RoutineQuest || {};

window.RoutineQuest.Settings = (() => {
  const Store = () => window.RoutineQuest.Store;
  const Utils = () => window.RoutineQuest.Utils;

  const AVATAR_EMOJIS = [
    '🧙‍♂️','👨‍🚀','🦸‍♂️','🧑‍💻','👩‍🎨','🧑‍🔬','🥷','🦊','🐉','🌟',
    '💀','🤖','👽','🎅','🧝','🧛','🧜‍♀️','🦄','🐸','🦁',
  ];

  /* ------------------------------------------------------------------ */
  /*  Public API                                                        */
  /* ------------------------------------------------------------------ */

  function init() {
    // Apply saved theme
    const settings = Store().getSettings();
    const savedTheme = settings.theme;

    if (savedTheme) {
      applyTheme(savedTheme);
    } else {
      // Detect system preference
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(prefersDark ? 'dark' : 'light');
    }

    // Apply saved time format
    const timeFormat = settings.timeFormat || '12h';
    applyTimeFormat(timeFormat);
  }

  function render(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const settings = Store().getSettings();
    const profile = Store().getProfile();
    const isDark = settings.theme === 'dark';
    const is24h = settings.timeFormat === '24h';

    // Notification status
    let notifStatus = 'default';
    if ('Notification' in window) {
      notifStatus = Notification.permission;
    }
    const notifEnabled = notifStatus === 'granted';
    const notifStatusLabel = {
      granted: '✅ Enabled',
      denied: '❌ Blocked by browser',
      default: '⏳ Not yet requested',
    }[notifStatus] || notifStatus;

    // Example time
    const exampleTime = is24h ? '14:30' : '2:30 PM';

    container.innerHTML = `
    <!-- Appearance -->
    <div class="settings-group">
      <h3>🎨 Appearance</h3>
      <div class="settings-list">
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">${isDark ? '🌙' : '☀️'} Theme</span>
            <span class="setting-desc">Switch between dark and light mode</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="setting-theme-toggle" ${isDark ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
    </div>

    <!-- Preferences -->
    <div class="settings-group">
      <h3>⚙️ Preferences</h3>
      <div class="settings-list">
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">🕐 Time Format</span>
            <span class="setting-desc">Example: ${exampleTime}</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="setting-time-toggle" ${is24h ? 'checked' : ''}>
            <span class="toggle-slider"></span>
          </label>
          <span class="setting-toggle-label" style="margin-left:8px;font-size:var(--fs-sm);color:var(--text-secondary)">${is24h ? '24h' : '12h'}</span>
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">🔔 Notifications</span>
            <span class="setting-desc">${notifStatusLabel}</span>
          </div>
          <label class="toggle-switch">
            <input type="checkbox" id="setting-notif-toggle" ${notifEnabled ? 'checked' : ''} ${notifStatus === 'denied' ? 'disabled' : ''}>
            <span class="toggle-slider"></span>
          </label>
        </div>
      </div>
    </div>

    <!-- Profile -->
    <div class="settings-group">
      <h3>👤 Profile</h3>
      <div class="settings-list">
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">📝 Username</span>
            <span class="setting-desc">${profile.username || 'Adventurer'}</span>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <input type="text" class="input" id="setting-username" value="${profile.username || 'Adventurer'}" maxlength="20" style="width:140px">
            <button class="btn btn-secondary btn-sm" id="setting-username-save">Save</button>
          </div>
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">🎭 Avatar</span>
            <span class="setting-desc">Current: ${profile.avatar || '🧙‍♂️'}</span>
          </div>
          <button class="btn btn-secondary btn-sm" id="setting-change-avatar">Change</button>
        </div>
      </div>
    </div>

    <!-- Avatar picker -->
    <div class="modal-overlay" id="settings-avatar-overlay">
      <div class="modal" style="max-width:340px">
        <div class="modal-header">
          <h2>Choose Avatar</h2>
          <button class="modal-close" id="settings-avatar-close">&times;</button>
        </div>
        <div class="emoji-selector" id="settings-avatar-selector">
          ${AVATAR_EMOJIS.map(em => `<button type="button" class="emoji-option settings-avatar-option" data-emoji="${em}">${em}</button>`).join('')}
        </div>
      </div>
    </div>

    <!-- Data -->
    <div class="settings-group">
      <h3>💾 Data</h3>
      <div class="settings-list">
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">📤 Export Data</span>
            <span class="setting-desc">Download all your data as JSON</span>
          </div>
          <button class="btn btn-secondary btn-sm" id="setting-export">Export</button>
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">📥 Import Data</span>
            <span class="setting-desc">Restore from a JSON backup</span>
          </div>
          <button class="btn btn-secondary btn-sm" id="setting-import">Import</button>
          <input type="file" accept=".json,application/json" id="setting-import-file" style="display:none">
        </div>
        <div class="setting-item">
          <div class="setting-info">
            <span class="setting-label">⚠️ Reset Progress</span>
            <span class="setting-desc">Delete all data and start fresh</span>
          </div>
          <button class="btn btn-danger btn-sm" id="setting-reset">Reset</button>
        </div>
      </div>
    </div>

    <!-- About -->
    <div class="settings-group">
      <h3>ℹ️ About</h3>
      <div class="settings-list">
        <div class="setting-item" style="flex-direction:column;align-items:flex-start;gap:4px">
          <span class="setting-label" style="font-size:var(--fs-lg);font-weight:700">RoutineQuest</span>
          <span class="setting-desc">Version 1.0.0</span>
          <span class="setting-desc" style="font-style:italic">Build better habits, one quest at a time 🗡️</span>
        </div>
      </div>
    </div>`;

    _bindSettingsEvents(container);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    const settings = Store().getSettings();
    settings.theme = theme;
    Store().saveSettings(settings);
  }

  function applyTimeFormat(format) {
    window.RoutineQuest.currentTimeFormat = format;
    const settings = Store().getSettings();
    settings.timeFormat = format;
    Store().saveSettings(settings);
    document.dispatchEvent(new CustomEvent('timeFormatChanged', { detail: { format } }));
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Event Binding                                          */
  /* ------------------------------------------------------------------ */

  function _bindSettingsEvents(container) {
    // Theme toggle
    const themeToggle = container.querySelector('#setting-theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('change', function () {
        const theme = this.checked ? 'dark' : 'light';
        applyTheme(theme);
        // Re-render to update icon
        render(container.id);
      });
    }

    // Time format toggle
    const timeToggle = container.querySelector('#setting-time-toggle');
    if (timeToggle) {
      timeToggle.addEventListener('change', function () {
        const format = this.checked ? '24h' : '12h';
        applyTimeFormat(format);
        render(container.id);
      });
    }

    // Notifications toggle
    const notifToggle = container.querySelector('#setting-notif-toggle');
    if (notifToggle) {
      notifToggle.addEventListener('change', function () {
        if (this.checked) {
          Notification.requestPermission().then(permission => {
            if (permission === 'granted') {
              Utils().showToast('Notifications enabled! 🔔', 'success');
            } else {
              this.checked = false;
              Utils().showToast('Notification permission denied.', 'error');
            }
            render(container.id);
          });
        }
      });
    }

    // Username save
    const usernameSaveBtn = container.querySelector('#setting-username-save');
    if (usernameSaveBtn) {
      usernameSaveBtn.addEventListener('click', () => {
        const input = container.querySelector('#setting-username');
        const newName = (input.value || '').trim() || 'Adventurer';
        Store().updateProfile({ username: newName });
        Utils().showToast('Username updated! ✨', 'success');
        render(container.id);
      });
    }

    // Avatar change
    const avatarBtn = container.querySelector('#setting-change-avatar');
    const avatarOverlay = container.querySelector('#settings-avatar-overlay');
    const avatarClose = container.querySelector('#settings-avatar-close');

    if (avatarBtn && avatarOverlay) {
      avatarBtn.addEventListener('click', () => {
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

      container.querySelectorAll('.settings-avatar-option').forEach(btn => {
        btn.addEventListener('click', function () {
          const emoji = this.dataset.emoji;
          Store().updateProfile({ avatar: emoji });
          avatarOverlay.classList.remove('active');
          Utils().showToast('Avatar updated! 🎭', 'success');
          render(container.id);
        });
      });
    }

    // Export
    const exportBtn = container.querySelector('#setting-export');
    if (exportBtn) {
      exportBtn.addEventListener('click', () => {
        const data = Store().exportData();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `routinequest-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        Utils().showToast('Data exported! 📤', 'success');
      });
    }

    // Import
    const importBtn = container.querySelector('#setting-import');
    const importFile = container.querySelector('#setting-import-file');
    if (importBtn && importFile) {
      importBtn.addEventListener('click', () => importFile.click());

      importFile.addEventListener('change', function () {
        const file = this.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (e) {
          try {
            const data = JSON.parse(e.target.result);
            Store().importData(data);
            Utils().showToast('Data imported successfully! 📥', 'success');
            render(container.id);
          } catch (err) {
            Utils().showToast('Invalid JSON file.', 'error');
          }
        };
        reader.readAsText(file);
        this.value = '';
      });
    }

    // Reset
    const resetBtn = container.querySelector('#setting-reset');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (!confirm('⚠️ Are you sure you want to reset ALL data?\n\nThis will delete all routines, progress, badges, and settings. This cannot be undone!')) {
          return;
        }
        if (!confirm('Really sure? All your XP, streaks, and badges will be lost forever!')) {
          return;
        }
        Store().resetAll();
        Utils().showToast('All data has been reset. 🔄', 'info');
        // Re-init theme
        init();
        render(container.id);
      });
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Module export                                                     */
  /* ------------------------------------------------------------------ */

  return {
    init,
    render,
    applyTheme,
    applyTimeFormat,
  };
})();
