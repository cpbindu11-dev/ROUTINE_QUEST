/**
 * RoutineQuest - Store Module
 * Data layer using LocalStorage
 * Key: 'routinequest_data'
 */
window.RoutineQuest = window.RoutineQuest || {};
window.RoutineQuest.Store = (function () {
  'use strict';

  const STORAGE_KEY = 'routinequest_data';

  let _data = null;

  // ─── Helpers ───────────────────────────────────────────────

  function generateId() {
    return 'rq_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  function getTodayStr() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function getTodayDayIndex() {
    return new Date().getDay(); // 0 = Sun … 6 = Sat
  }

  // ─── Defaults ──────────────────────────────────────────────

  function _createDefaults() {
    return {
      routines: [],
      profile: {
        username: 'Adventurer',
        avatarEmoji: '🧙',
        xp: 0,
        level: 1,
        currentStreak: 0,
        longestStreak: 0,
        lastCompletionDate: null,
        totalCompleted: 0,
        unlockedBadges: [],
        stepCounts: {}
      },
      settings: {
        theme: 'dark',
        timeFormat: '12h',
        notificationsEnabled: true
      },
      activityLog: []
    };
  }

  // ─── Persistence ───────────────────────────────────────────

  function _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(_data));
    } catch (e) {
      console.error('[RoutineQuest.Store] Failed to save:', e);
    }
  }

  function init() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        _data = JSON.parse(raw);
        // Ensure every top-level key exists (forward-compat)
        const defaults = _createDefaults();
        for (const key of Object.keys(defaults)) {
          if (_data[key] === undefined) {
            _data[key] = defaults[key];
          }
        }
        // Ensure profile sub-keys
        for (const key of Object.keys(defaults.profile)) {
          if (_data.profile[key] === undefined) {
            _data.profile[key] = defaults.profile[key];
          }
        }
        // Ensure settings sub-keys
        for (const key of Object.keys(defaults.settings)) {
          if (_data.settings[key] === undefined) {
            _data.settings[key] = defaults.settings[key];
          }
        }
      } else {
        _data = _createDefaults();
      }
    } catch (e) {
      console.warn('[RoutineQuest.Store] Corrupt data, resetting.', e);
      _data = _createDefaults();
    }
    _save();
  }

  // ─── Routines ──────────────────────────────────────────────

  function getRoutines() {
    return _data.routines;
  }

  function getRoutine(id) {
    return _data.routines.find(r => r.id === id) || null;
  }

  function saveRoutine(routine) {
    const idx = _data.routines.findIndex(r => r.id === routine.id);
    if (idx !== -1) {
      _data.routines[idx] = { ..._data.routines[idx], ...routine };
    } else {
      routine.id = routine.id || generateId();
      routine.createdAt = routine.createdAt || new Date().toISOString();
      routine.completedDates = routine.completedDates || [];
      _data.routines.push(routine);
    }
    _save();
    return routine;
  }

  function deleteRoutine(id) {
    _data.routines = _data.routines.filter(r => r.id !== id);
    // Also remove related activity log entries
    _data.activityLog = _data.activityLog.filter(e => e.routineId !== id);
    _save();
  }

  function isRoutineCompletedToday(id) {
    const routine = getRoutine(id);
    if (!routine || !routine.completedDates) return false;
    return routine.completedDates.includes(getTodayStr());
  }

  function completeRoutine(id) {
    const routine = getRoutine(id);
    if (!routine) return null;

    const today = getTodayStr();
    if (!routine.completedDates) {
      routine.completedDates = [];
    }
    if (!routine.completedDates.includes(today)) {
      routine.completedDates.push(today);
    }

    _data.profile.totalCompleted += 1;

    _data.activityLog.push({
      date: today,
      routineId: id,
      completedAt: new Date().toISOString()
    });

    _save();
    return routine;
  }

  function uncompleteRoutine(id) {
    const routine = getRoutine(id);
    if (!routine) return null;

    const today = getTodayStr();
    if (!routine.completedDates) {
      routine.completedDates = [];
    }
    routine.completedDates = routine.completedDates.filter(d => d !== today);

    if (_data.profile.totalCompleted > 0) {
      _data.profile.totalCompleted -= 1;
    }

    // Remove today's log entry for this routine
    _data.activityLog = _data.activityLog.filter(
      e => !(e.routineId === id && e.date === today)
    );

    _save();
    return routine;
  }

  function getTodaysRoutines() {
    const dayIndex = getTodayDayIndex();
    return _data.routines
      .filter(r => r.repeatDays && r.repeatDays.includes(dayIndex))
      .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }

  // ─── Profile ───────────────────────────────────────────────

  function getProfile() {
    const profile = _data.profile;
    
    // Normalize avatar
    if (profile.avatarEmoji && !profile.avatar) profile.avatar = profile.avatarEmoji;
    if (profile.avatar && !profile.avatarEmoji) profile.avatarEmoji = profile.avatar;
    
    // Normalize totalXP
    profile.totalXP = profile.xp || 0;
    
    // Normalize steps
    const today = getTodayStr();
    if (!profile.stepCounts) profile.stepCounts = {};
    if (!profile.stepHistory) profile.stepHistory = {};
    
    // Merge stepHistory and stepCounts
    Object.assign(profile.stepCounts, profile.stepHistory);
    Object.assign(profile.stepHistory, profile.stepCounts);
    
    profile.todaySteps = profile.stepCounts[today] || 0;
    
    return profile;
  }

  function updateProfile(updates) {
    if (updates.avatar && !updates.avatarEmoji) {
      updates.avatarEmoji = updates.avatar;
    } else if (updates.avatarEmoji && !updates.avatar) {
      updates.avatar = updates.avatarEmoji;
    }
    
    if (updates.xp !== undefined) {
      updates.totalXP = updates.xp;
    } else if (updates.totalXP !== undefined) {
      updates.xp = updates.totalXP;
    }
    
    // Merge step updates
    if (updates.stepHistory) {
      if (!_data.profile.stepCounts) _data.profile.stepCounts = {};
      Object.assign(_data.profile.stepCounts, updates.stepHistory);
      updates.stepHistory = { ..._data.profile.stepCounts };
    } else if (updates.stepCounts) {
      if (!_data.profile.stepHistory) _data.profile.stepHistory = {};
      Object.assign(_data.profile.stepHistory, updates.stepCounts);
      updates.stepHistory = { ..._data.profile.stepHistory };
    }
    
    // Handle todaySteps
    const today = getTodayStr();
    if (updates.todaySteps !== undefined) {
      if (!_data.profile.stepCounts) _data.profile.stepCounts = {};
      if (!_data.profile.stepHistory) _data.profile.stepHistory = {};
      _data.profile.stepCounts[today] = updates.todaySteps;
      _data.profile.stepHistory[today] = updates.todaySteps;
    }
    
    Object.assign(_data.profile, updates);
    _save();
    
    // Dispatch update event
    document.dispatchEvent(new CustomEvent('profileUpdated'));
  }

  // ─── Settings ──────────────────────────────────────────────

  function getSettings() {
    return _data.settings;
  }

  function updateSettings(updates) {
    Object.assign(_data.settings, updates);
    _save();
  }

  function saveSettings(settings) {
    return updateSettings(settings);
  }

  // ─── Activity Log ─────────────────────────────────────────

  function getActivityLog() {
    return _data.activityLog;
  }

  function getActivityForDate(dateStr) {
    return _data.activityLog.filter(e => e.date === dateStr);
  }

  function getCompletionCountForDate(dateStr) {
    return _data.activityLog.filter(e => e.date === dateStr).length;
  }

  // ─── Step Counts ──────────────────────────────────────────

  function getStepCount(dateStr) {
    return (_data.profile.stepCounts && _data.profile.stepCounts[dateStr]) || 0;
  }

  function setStepCount(dateStr, count) {
    if (!_data.profile.stepCounts) {
      _data.profile.stepCounts = {};
    }
    if (!_data.profile.stepHistory) {
      _data.profile.stepHistory = {};
    }
    _data.profile.stepCounts[dateStr] = count;
    _data.profile.stepHistory[dateStr] = count;
    _data.profile.todaySteps = count;
    _save();
  }

  // ─── Import / Export / Reset ───────────────────────────────

  function exportData() {
    return JSON.stringify(_data, null, 2);
  }

  function importData(jsonStr) {
    try {
      const parsed = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;
      _data = parsed;
      _save();
      init(); // reinitialize to fill any missing defaults
      document.dispatchEvent(new CustomEvent('dataImported'));
    } catch (e) {
      console.error('[RoutineQuest.Store] Import failed:', e);
      throw new Error('Invalid JSON data');
    }
  }

  function resetAll() {
    localStorage.removeItem(STORAGE_KEY);
    _data = _createDefaults();
    _save();
  }

  // Adapter routines API
  function getAllRoutines() {
    return getRoutines();
  }

  function getRoutineById(id) {
    return getRoutine(id);
  }

  function addRoutine(routine) {
    routine.id = generateId();
    routine.createdAt = new Date().toISOString();
    routine.completedDates = [];
    _data.routines.push(routine);
    _save();
    document.dispatchEvent(new CustomEvent('routineChanged', { detail: { id: routine.id } }));
    return routine;
  }

  function updateRoutine(id, updates) {
    const routine = getRoutine(id);
    if (routine) {
      Object.assign(routine, updates);
      _save();
      document.dispatchEvent(new CustomEvent('routineChanged', { detail: { id } }));
    }
    return routine;
  }

  // ─── Public API ────────────────────────────────────────────

  return {
    init,
    _save,
    generateId,
    getTodayStr,
    getTodayDayIndex,
    getRoutines,
    getRoutine,
    saveRoutine,
    deleteRoutine,
    isRoutineCompletedToday,
    completeRoutine,
    uncompleteRoutine,
    getTodaysRoutines,
    getProfile,
    updateProfile,
    getSettings,
    updateSettings,
    saveSettings,
    getActivityLog,
    getActivityForDate,
    getCompletionCountForDate,
    getStepCount,
    setStepCount,
    exportData,
    importData,
    resetAll,
    getAllRoutines,
    getRoutineById,
    addRoutine,
    updateRoutine
  };
})();
