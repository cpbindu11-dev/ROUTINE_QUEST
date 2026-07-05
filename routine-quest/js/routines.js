/**
 * RoutineQuest — Routines Module
 * Manages the routine list view, add/edit modal, completion handling,
 * and browser notification reminders.
 */
window.RoutineQuest = window.RoutineQuest || {};

window.RoutineQuest.Routines = (() => {
  const Store = () => window.RoutineQuest.Store;
  const Utils = () => window.RoutineQuest.Utils;
  const Gamification = () => window.RoutineQuest.Gamification;

  let _editingRoutineId = null;
  let _scheduledReminders = [];
  let _modalInjected = false;

  const MOTIVATIONAL_MESSAGES = [
    'Great job! 💪',
    "You're on fire! 🔥",
    'Keep it up! ⭐',
    'Amazing discipline! 🏆',
    'Crushing it! 💎',
    'One step closer! 🎯',
    'Routine master! 🧙',
    'Unstoppable! 🚀',
    'Way to go! 🎉',
    'Proud of you! 🌟',
  ];

  const EMOJI_OPTIONS = [
    '🏃','💪','🧘','📚','🎯','🏋️','☀️','🌙','💤','🥗',
    '🧠','🎨','🎵','🏊','🚴','💻','📝','🧹','🛀','💊',
    '🫁','🥤','🍎','🧘‍♀️','🌅','🏡','📖','✍️','🎮','🧩',
  ];

  /* ------------------------------------------------------------------ */
  /*  Public API                                                        */
  /* ------------------------------------------------------------------ */

  function init() {
    _injectModal();
    _bindModalEvents();
  }

  function renderDashboardRoutines(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const todaysRoutines = Store().getTodaysRoutines();

    if (!todaysRoutines || todaysRoutines.length === 0) {
      container.innerHTML = `
        <div style="text-align:center;padding:32px 16px;color:var(--text-secondary)">
          <div style="font-size:3rem;margin-bottom:12px">📋</div>
          <p>No routines scheduled for today.</p>
          <button class="btn btn-primary" style="margin-top:16px" onclick="window.RoutineQuest.Routines.showAddRoutineModal()">
            + Add Your First Routine
          </button>
        </div>`;
      return;
    }

    // Sort by time
    const sorted = [...todaysRoutines].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    container.innerHTML = sorted.map(r => _renderRoutineItem(r, true)).join('');
    _bindCompletionHandlers(container);
  }

  function renderRoutinesList(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const allRoutines = Store().getAllRoutines();

    if (!allRoutines || allRoutines.length === 0) {
      container.innerHTML = `
        <div style="text-align:center;padding:48px 16px;color:var(--text-secondary)">
          <div style="font-size:3rem;margin-bottom:12px">🗺️</div>
          <p>Your quest log is empty!</p>
          <button class="btn btn-primary" style="margin-top:16px" onclick="window.RoutineQuest.Routines.showAddRoutineModal()">
            + Create a Routine
          </button>
        </div>`;
      return;
    }

    // Group by time-of-day
    const groups = { morning: [], afternoon: [], evening: [], night: [] };
    allRoutines.forEach(r => {
      const hour = parseInt((r.time || '12:00').split(':')[0], 10);
      if (hour < 12) groups.morning.push(r);
      else if (hour < 17) groups.afternoon.push(r);
      else if (hour < 21) groups.evening.push(r);
      else groups.night.push(r);
    });

    const labels = {
      morning: '🌅 Morning',
      afternoon: '☀️ Afternoon',
      evening: '🌇 Evening',
      night: '🌙 Night',
    };

    let html = '';
    for (const [key, routines] of Object.entries(groups)) {
      if (routines.length === 0) continue;
      const sorted = [...routines].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      html += `<div class="routine-group">
        <h3 style="margin-bottom:12px;color:var(--text-secondary);font-size:var(--fs-sm);text-transform:uppercase;letter-spacing:1px">${labels[key]}</h3>
        ${sorted.map(r => _renderRoutineItem(r, false)).join('')}
      </div>`;
    }

    container.innerHTML = html;
    _bindCompletionHandlers(container);
  }

  function showAddRoutineModal() {
    _editingRoutineId = null;
    _resetForm();
    const overlay = document.getElementById('routine-modal-overlay');
    overlay.querySelector('.modal-header h2').textContent = 'New Routine';
    document.getElementById('routine-delete').style.display = 'none';
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function showEditRoutineModal(routineId) {
    const routine = Store().getRoutineById(routineId);
    if (!routine) return;

    _editingRoutineId = routineId;
    _resetForm();

    const overlay = document.getElementById('routine-modal-overlay');
    overlay.querySelector('.modal-header h2').textContent = 'Edit Routine';

    document.getElementById('routine-name').value = routine.name || '';
    document.getElementById('routine-time').value = routine.time || '';

    // Set selected emoji
    const emojiCells = document.querySelectorAll('#emoji-selector .emoji-option');
    emojiCells.forEach(el => {
      el.classList.toggle('selected', el.dataset.emoji === routine.emoji);
    });

    // Set repeat days
    const dayBtns = document.querySelectorAll('#day-picker .day-btn');
    dayBtns.forEach(btn => {
      const day = parseInt(btn.dataset.day, 10);
      btn.classList.toggle('active', (routine.repeatDays || []).includes(day));
    });

    // Alarm
    const alarmCheck = document.getElementById('routine-alarm');
    alarmCheck.checked = !!routine.alarmEnabled;
    document.getElementById('sound-section').style.display = routine.alarmEnabled ? 'block' : 'none';
    if (routine.customSound) {
      document.getElementById('alarm-sound-select').value = 'custom';
      document.getElementById('sound-upload').style.display = 'block';
    } else if (routine.alarmSound) {
      document.getElementById('alarm-sound-select').value = routine.alarmSound;
    }

    document.getElementById('routine-delete').style.display = 'block';
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function scheduleReminders() {
    // Clear existing
    _scheduledReminders.forEach(id => clearTimeout(id));
    _scheduledReminders = [];

    if (Notification.permission !== 'granted') return;

    const todaysRoutines = Store().getTodaysRoutines();
    if (!todaysRoutines) return;

    const now = Date.now();
    todaysRoutines.forEach(routine => {
      if (!routine.time) return;
      const [h, m] = routine.time.split(':').map(Number);
      const target = new Date();
      target.setHours(h, m, 0, 0);
      const reminderTime = target.getTime() - 10 * 60 * 1000; // 10 min before
      const delay = reminderTime - now;

      if (delay > 0) {
        const tid = setTimeout(() => {
          new Notification('⏰ Routine Reminder', {
            body: `${routine.emoji} ${routine.name} starts in 10 minutes!`,
            icon: '🔔',
          });
        }, delay);
        _scheduledReminders.push(tid);
      }
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Rendering                                              */
  /* ------------------------------------------------------------------ */

  function _renderRoutineItem(routine, isCompact) {
    const today = new Date().toISOString().slice(0, 10);
    const completedToday = Store().isRoutineCompletedToday
      ? Store().isRoutineCompletedToday(routine.id)
      : (routine.completedDates || []).includes(today);

    const formattedTime = Utils().formatTime
      ? Utils().formatTime(routine.time, window.RoutineQuest.currentTimeFormat)
      : routine.time;

    if (isCompact && completedToday) {
      return `
        <div class="routine-item completed-simple" data-routine-id="${routine.id}">
          <div class="routine-info">
            <span class="routine-name-completed">✔️ ${routine.name} completed</span>
          </div>
          <span class="routine-time-completed">${formattedTime}</span>
        </div>`;
    }

    const doneClass = completedToday ? 'completed' : '';
    const checkClass = completedToday ? 'checked' : '';

    const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    let daysHtml = '';
    if (!isCompact && routine.repeatDays && routine.repeatDays.length > 0) {
      if (routine.repeatDays.length === 7) {
        daysHtml = `<span class="routine-days-summary">Every Day</span>`;
      } else if (routine.repeatDays.length === 5 && !routine.repeatDays.includes(0) && !routine.repeatDays.includes(6)) {
        daysHtml = `<span class="routine-days-summary">Weekdays</span>`;
      } else if (routine.repeatDays.length === 2 && routine.repeatDays.includes(0) && routine.repeatDays.includes(6)) {
        daysHtml = `<span class="routine-days-summary">Weekends</span>`;
      } else {
        daysHtml = `<div class="routine-days">
          ${routine.repeatDays.map(d => `<span class="day-dot active">${DAY_LABELS[d]}</span>`).join('')}
        </div>`;
      }
    }

    const statusHtml = completedToday
      ? `<div class="routine-status-completed">Completed</div>`
      : `
        <div class="routine-check ${checkClass}" data-routine-id="${routine.id}" role="checkbox" aria-checked="${completedToday}" tabindex="0">
          <svg viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" class="check-circle"/>
            <path d="M8 12.5l2.5 2.5 5.5-5.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="check-mark"/>
          </svg>
        </div>`;

    return `
      <div class="routine-item ${doneClass}" data-routine-id="${routine.id}">
        <div class="routine-item-left">
          ${statusHtml}
          <div class="routine-info" ${!isCompact ? `onclick="window.RoutineQuest.Routines.showEditRoutineModal('${routine.id}')"` : ''}>
            <div class="routine-emoji">${routine.emoji || '📌'}</div>
            <span class="routine-name">${routine.name}</span>
          </div>
        </div>
        <div class="routine-item-right">
          <span class="routine-time">${formattedTime}</span>
          ${daysHtml}
        </div>
      </div>`;
  }

  function _bindCompletionHandlers(container) {
    container.querySelectorAll('.routine-check').forEach(el => {
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        const routineId = this.dataset.routineId;
        _handleComplete(routineId, this);
      });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const routineId = this.dataset.routineId;
          _handleComplete(routineId, this);
        }
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Completion                                             */
  /* ------------------------------------------------------------------ */

  function _handleComplete(routineId, checkboxElement) {
    const isCompleted = Store().isRoutineCompletedToday
      ? Store().isRoutineCompletedToday(routineId)
      : checkboxElement.classList.contains('checked');

    if (isCompleted) {
      // Once completed, it stays completed to prevent duplicate XP/streaks
      return;
    }

    // Complete routine via gamification
    const result = Gamification().completeRoutine(routineId);

    // Visual feedback
    checkboxElement.classList.add('checked');
    checkboxElement.closest('.routine-card').classList.add('completed');

    // Emoji burst
    Utils().showEmojiBurst(['✅', '🎉', '⭐', '💪'], checkboxElement);

    // Sound
    Utils().playSound('complete');

    // Toast
    const msg = MOTIVATIONAL_MESSAGES[Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length)];
    Utils().showToast(msg, 'success');

    // Level up
    if (result && result.leveledUp) {
      Utils().showLevelUpAnimation(result.newLevel);
      Utils().playSound('levelup');
    }

    // New badges
    if (result && result.newBadges && result.newBadges.length > 0) {
      result.newBadges.forEach(badge => {
        Utils().showToast(`${badge.icon || '🏅'} Badge Unlocked: ${badge.name}`, 'success');
        Utils().playSound('badge');
      });
    }

    // All daily done
    if (result && result.allDailyDone) {
      Utils().showConfetti(4000);
      Utils().showToast('🎉 All routines completed! +25 XP bonus!', 'success');
    }

    _refreshViews();

    // Dispatch custom event
    document.dispatchEvent(new CustomEvent('routineCompleted', { detail: { routineId, result } }));
  }

  function _refreshViews() {
    // Try refreshing common container IDs
    const dashboardContainer = document.getElementById('dashboard-routines');
    if (dashboardContainer) renderDashboardRoutines('dashboard-routines');

    const routinesContainer = document.getElementById('routines-list');
    if (routinesContainer) renderRoutinesList('routines-list');
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Modal                                                  */
  /* ------------------------------------------------------------------ */

  function _injectModal() {
    if (_modalInjected) return;
    _modalInjected = true;

    const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

    const emojiGrid = EMOJI_OPTIONS.map(
      em => `<button type="button" class="emoji-option" data-emoji="${em}">${em}</button>`
    ).join('');

    const dayPicker = DAY_LABELS.map(
      (label, i) => `<button type="button" class="day-btn" data-day="${i}">${label}</button>`
    ).join('');

    const modalHtml = `
    <div class="modal-overlay" id="routine-modal-overlay">
      <div class="modal">
        <div class="modal-header">
          <h2>New Routine</h2>
          <button class="modal-close" id="routine-modal-close">&times;</button>
        </div>
        <form class="routine-form" id="routine-form">
          <div class="input-group">
            <label>Routine Name</label>
            <input type="text" class="input" id="routine-name" placeholder="e.g., Morning Run" required maxlength="50">
          </div>
          <div class="input-group">
            <label>Choose Emoji</label>
            <div class="emoji-selector" id="emoji-selector">${emojiGrid}</div>
          </div>
          <div class="input-group">
            <label>Time</label>
            <input type="time" class="input" id="routine-time" required>
          </div>
          <div class="input-group">
            <label>Repeat Days</label>
            <div class="day-picker" id="day-picker">${dayPicker}</div>
          </div>
          <div class="input-group">
            <label>Alarm</label>
            <div style="display:flex;align-items:center;justify-content:space-between">
              <span style="color:var(--text-secondary)">Enable alarm</span>
              <label class="toggle-switch">
                <input type="checkbox" id="routine-alarm">
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
          <div class="input-group" id="sound-section" style="display:none">
            <label>Alarm Sound</label>
            <div style="display:flex;gap:8px">
              <select class="select" id="alarm-sound-select" style="flex:1">
                <option value="default">🔔 Default Chime</option>
                <option value="gentle">🌊 Gentle Wave</option>
                <option value="energetic">⚡ Energetic Beep</option>
                <option value="custom">🎵 Upload Custom</option>
              </select>
              <button type="button" class="btn btn-secondary" id="sound-preview-btn" style="padding:10px 14px">🔊 Play</button>
            </div>
            <div class="sound-upload-area" id="sound-upload" style="display:none;margin-top:8px">
              <p>📁 Click to upload audio file</p>
              <p style="font-size:var(--fs-xs);color:var(--text-muted)">MP3 or WAV, max 3MB</p>
              <input type="file" accept="audio/*" id="sound-file" style="display:none">
            </div>
          </div>
          <div style="display:flex;gap:12px;margin-top:8px">
            <button type="button" class="btn btn-secondary" style="flex:1" id="routine-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary" style="flex:1">Save Routine</button>
          </div>
          <button type="button" class="btn btn-danger" style="width:100%;margin-top:8px;display:none" id="routine-delete">Delete Routine</button>
        </form>
      </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  function _bindModalEvents() {
    // Close
    document.getElementById('routine-modal-close').addEventListener('click', _closeModal);
    document.getElementById('routine-cancel').addEventListener('click', _closeModal);
    document.getElementById('routine-modal-overlay').addEventListener('click', e => {
      if (e.target.id === 'routine-modal-overlay') _closeModal();
    });

    // Emoji selector
    document.querySelectorAll('#emoji-selector .emoji-option').forEach(btn => {
      btn.addEventListener('click', function () {
        document.querySelectorAll('#emoji-selector .emoji-option').forEach(b => b.classList.remove('selected'));
        this.classList.add('selected');
      });
    });

    // Day picker
    document.querySelectorAll('#day-picker .day-btn').forEach(btn => {
      btn.addEventListener('click', function () {
        this.classList.toggle('active');
      });
    });

    // Sound preview triggers
    let isPlayingPreview = false;
    let previewTimeout = null;
    const previewBtn = document.getElementById('sound-preview-btn');

    function stopPreview() {
      if (previewTimeout) clearTimeout(previewTimeout);
      if (window.RoutineQuest.Alarm && window.RoutineQuest.Alarm.stopPreview) {
        window.RoutineQuest.Alarm.stopPreview();
      }
      previewBtn.textContent = '🔊 Play';
      isPlayingPreview = false;
    }

    function startPlaying(soundType, customSound) {
      if (soundType === 'custom' && !customSound) {
        Utils().showToast('Please upload an audio file first.', 'error');
        return;
      }
      
      if (window.RoutineQuest.Alarm && window.RoutineQuest.Alarm.playPreview) {
        window.RoutineQuest.Alarm.playPreview(soundType, customSound);
      }
      previewBtn.textContent = '⏹️ Stop';
      isPlayingPreview = true;
      
      if (previewTimeout) clearTimeout(previewTimeout);
      previewTimeout = setTimeout(() => {
        previewBtn.textContent = '🔊 Play';
        isPlayingPreview = false;
      }, 2000);
    }

    previewBtn.addEventListener('click', function() {
      if (isPlayingPreview) {
        stopPreview();
        return;
      }
      
      const soundType = document.getElementById('alarm-sound-select').value;
      let customSound = null;
      if (soundType === 'custom') {
        const fileInput = document.getElementById('sound-file');
        if (fileInput.files[0]) {
          const reader = new FileReader();
          reader.onload = function(e) {
            customSound = e.target.result;
            startPlaying(soundType, customSound);
          };
          reader.readAsDataURL(fileInput.files[0]);
          return;
        } else if (_editingRoutineId) {
          const routine = Store().getRoutineById(_editingRoutineId);
          if (routine) customSound = routine.customSound;
        }
      }
      
      startPlaying(soundType, customSound);
    });

    // Alarm toggle
    document.getElementById('routine-alarm').addEventListener('change', function () {
      const showSection = this.checked;
      document.getElementById('sound-section').style.display = showSection ? 'block' : 'none';
      if (showSection) {
        const soundType = document.getElementById('alarm-sound-select').value;
        if (soundType !== 'custom') {
          startPlaying(soundType, null);
        }
      } else {
        stopPreview();
      }
    });

    // Sound select change
    document.getElementById('alarm-sound-select').addEventListener('change', function () {
      const isCustom = this.value === 'custom';
      document.getElementById('sound-upload').style.display = isCustom ? 'block' : 'none';
      if (!isCustom) {
        startPlaying(this.value, null);
      } else {
        stopPreview();
      }
    });

    // Sound upload area click
    document.getElementById('sound-upload').addEventListener('click', () => {
      document.getElementById('sound-file').click();
    });

    // File input
    document.getElementById('sound-file').addEventListener('change', function () {
      const file = this.files[0];
      if (!file) return;
      if (file.size > 3 * 1024 * 1024) {
        Utils().showToast('File too large. Max 3MB.', 'error');
        this.value = '';
        return;
      }
      const uploadArea = document.getElementById('sound-upload');
      uploadArea.querySelector('p').textContent = `📎 ${file.name}`;
      
      // Auto-preview custom upload
      const reader = new FileReader();
      reader.onload = function(e) {
        startPlaying('custom', e.target.result);
      };
      reader.readAsDataURL(file);
    });

    // Delete
    document.getElementById('routine-delete').addEventListener('click', () => {
      if (_editingRoutineId) _handleDeleteRoutine(_editingRoutineId);
    });

    // Form submit
    document.getElementById('routine-form').addEventListener('submit', e => {
      e.preventDefault();
      stopPreview();
      _handleSaveRoutine();
    });
  }

  function _closeModal() {
    const overlay = document.getElementById('routine-modal-overlay');
    overlay.classList.remove('active');
    document.body.style.overflow = '';
  }

  function _resetForm() {
    document.getElementById('routine-form').reset();
    document.querySelectorAll('#emoji-selector .emoji-option').forEach(b => b.classList.remove('selected'));
    document.querySelectorAll('#day-picker .day-btn').forEach(b => b.classList.remove('active'));
    document.getElementById('sound-section').style.display = 'none';
    document.getElementById('sound-upload').style.display = 'none';
    const uploadArea = document.getElementById('sound-upload');
    if (uploadArea) uploadArea.querySelector('p').textContent = '📁 Click to upload audio file';
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Save / Delete                                          */
  /* ------------------------------------------------------------------ */

  function _handleSaveRoutine() {
    const name = document.getElementById('routine-name').value.trim();
    const time = document.getElementById('routine-time').value;

    if (!name || !time) {
      Utils().showToast('Please fill in name and time.', 'error');
      return;
    }

    // Selected emoji
    const selectedEmoji = document.querySelector('#emoji-selector .emoji-option.selected');
    const emoji = selectedEmoji ? selectedEmoji.dataset.emoji : '📌';

    // Repeat days
    const repeatDays = [];
    document.querySelectorAll('#day-picker .day-btn.active').forEach(btn => {
      repeatDays.push(parseInt(btn.dataset.day, 10));
    });
    if (repeatDays.length === 0) {
      // Default to every day
      for (let i = 0; i < 7; i++) repeatDays.push(i);
    }

    const alarmEnabled = document.getElementById('routine-alarm').checked;
    const alarmSound = document.getElementById('alarm-sound-select').value;

    const formData = { name, emoji, time, repeatDays, alarmEnabled, alarmSound };

    // Handle custom sound upload
    const fileInput = document.getElementById('sound-file');
    if (alarmEnabled && alarmSound === 'custom' && fileInput.files[0]) {
      const reader = new FileReader();
      reader.onload = function (e) {
        formData.customSound = e.target.result; // base64 data URL
        _saveRoutine(formData);
      };
      reader.readAsDataURL(fileInput.files[0]);
    } else {
      _saveRoutine(formData);
    }
  }

  function _saveRoutine(formData) {
    if (_editingRoutineId) {
      Store().updateRoutine(_editingRoutineId, formData);
      Utils().showToast('Routine updated! ✏️', 'success');
    } else {
      Store().addRoutine(formData);
      Utils().showToast('Routine created! 🎉', 'success');
    }

    _closeModal();
    _refreshViews();
    scheduleReminders();

    // Re-schedule alarms if Alarm module exists
    if (window.RoutineQuest.Alarm && window.RoutineQuest.Alarm.scheduleAlarms) {
      window.RoutineQuest.Alarm.scheduleAlarms();
    }
  }

  function _handleDeleteRoutine(routineId) {
    if (!confirm('Are you sure you want to delete this routine? This action cannot be undone.')) return;

    Store().deleteRoutine(routineId);
    Utils().showToast('Routine deleted 🗑️', 'info');
    _closeModal();
    _refreshViews();
    scheduleReminders();

    if (window.RoutineQuest.Alarm && window.RoutineQuest.Alarm.scheduleAlarms) {
      window.RoutineQuest.Alarm.scheduleAlarms();
    }
  }

  /* ------------------------------------------------------------------ */
  /*  Module export                                                     */
  /* ------------------------------------------------------------------ */

  return {
    init,
    renderDashboardRoutines,
    renderRoutinesList,
    showAddRoutineModal,
    showEditRoutineModal,
    scheduleReminders,
  };
})();
