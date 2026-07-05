/**
 * RoutineQuest - Gamification Module
 * XP, leveling, streaks, and badge engine
 */
window.RoutineQuest = window.RoutineQuest || {};
window.RoutineQuest.Gamification = (function () {
  'use strict';

  // ─── Constants ─────────────────────────────────────────────

  const XP_PER_ROUTINE = 10;
  const XP_BONUS_ALL_DAILY = 25;
  const XP_PER_LEVEL = 100; // each level requires 100 more XP than previous (triangular)

  // ─── Badges ────────────────────────────────────────────────

  const BADGES = [
    {
      id: 'first_flame',
      name: 'First Flame',
      icon: '🔥',
      description: 'Complete your first routine',
      condition: function (profile, store) {
        return profile.totalCompleted >= 1;
      }
    },
    {
      id: 'high_five',
      name: 'High Five',
      icon: '🖐️',
      description: 'Complete 5 routines',
      condition: function (profile, store) {
        return profile.totalCompleted >= 5;
      }
    },
    {
      id: 'streak_starter',
      name: 'Streak Starter',
      icon: '⚡',
      description: '3-day streak',
      condition: function (profile) {
        return profile.currentStreak >= 3;
      }
    },
    {
      id: 'week_warrior',
      name: 'Week Warrior',
      icon: '🌟',
      description: '7-day streak',
      condition: function (profile) {
        return profile.currentStreak >= 7;
      }
    },
    {
      id: 'fortnight_fighter',
      name: 'Fortnight Fighter',
      icon: '⚔️',
      description: '14-day streak',
      condition: function (profile) {
        return profile.currentStreak >= 14;
      }
    },
    {
      id: 'diamond_grinder',
      name: 'Diamond Grinder',
      icon: '💎',
      description: '30-day streak',
      condition: function (profile) {
        return profile.currentStreak >= 30;
      }
    },
    {
      id: 'half_century',
      name: 'Half Century',
      icon: '🎯',
      description: 'Complete 50 routines',
      condition: function (profile, store) {
        return profile.totalCompleted >= 50;
      }
    },
    {
      id: 'century_club',
      name: 'Century Club',
      icon: '🏆',
      description: 'Complete 100 routines',
      condition: function (profile, store) {
        return profile.totalCompleted >= 100;
      }
    },
    {
      id: 'early_bird',
      name: 'Early Bird',
      icon: '🐦',
      description: 'Complete a routine before 7 AM',
      condition: function (profile, store) {
        var log = store.getActivityLog();
        return log.some(function (e) {
          var h = new Date(e.completedAt).getHours();
          return h < 7;
        });
      }
    },
    {
      id: 'night_owl',
      name: 'Night Owl',
      icon: '🦉',
      description: 'Complete a routine after 10 PM',
      condition: function (profile, store) {
        var log = store.getActivityLog();
        return log.some(function (e) {
          var h = new Date(e.completedAt).getHours();
          return h >= 22;
        });
      }
    },
    {
      id: 'perfectionist',
      name: 'Perfectionist',
      icon: '✨',
      description: 'Complete all daily routines in a day',
      condition: function (profile, store) {
        var today = store.getTodayStr();
        var todayRoutines = store.getTodaysRoutines();
        return (
          todayRoutines.length > 0 &&
          todayRoutines.every(function (r) {
            return r.completedDates && r.completedDates.includes(today);
          })
        );
      }
    },
    {
      id: 'legendary',
      name: 'Legendary',
      icon: '🦄',
      description: '100-day streak',
      condition: function (profile) {
        return profile.currentStreak >= 100;
      }
    },
    {
      id: 'routine_builder',
      name: 'Routine Builder',
      icon: '🏗️',
      description: 'Create 5 routines',
      condition: function (profile, store) {
        return store.getRoutines().length >= 5;
      }
    },
    {
      id: 'ten_k_steps',
      name: '10K Steps',
      icon: '👟',
      description: 'Log 10,000 steps in a day',
      condition: function (profile) {
        var counts = profile.stepCounts || {};
        return Object.values(counts).some(function (c) {
          return c >= 10000;
        });
      }
    },
    {
      id: 'walker',
      name: 'Daily Walker',
      icon: '🚶',
      description: 'Log steps for 7 consecutive days',
      condition: function (profile) {
        var counts = profile.stepCounts || {};
        var dates = Object.keys(counts)
          .filter(function (d) { return counts[d] > 0; })
          .sort();
        if (dates.length < 7) return false;
        var consecutive = 1;
        for (var i = 1; i < dates.length; i++) {
          var prev = new Date(dates[i - 1]);
          var curr = new Date(dates[i]);
          var diff = (curr - prev) / (1000 * 60 * 60 * 24);
          if (diff === 1) {
            consecutive++;
            if (consecutive >= 7) return true;
          } else {
            consecutive = 1;
          }
        }
        return consecutive >= 7;
      }
    }
  ];

  // ─── XP / Leveling ────────────────────────────────────────

  /**
   * Total XP needed to reach a given level.
   * Formula: level * (level - 1) * 50
   * Level 1 = 0, Level 2 = 100, Level 3 = 300, Level 4 = 600, ...
   */
  function getXPForLevel(level) {
    return level * (level - 1) * 50;
  }

  /**
   * Find the highest level where getXPForLevel(level) <= xp
   */
  function getLevelForXP(xp) {
    let level = 1;
    while (getXPForLevel(level + 1) <= xp) {
      level++;
    }
    return level;
  }

  /**
   * Returns detailed XP progress info.
   */
  function getXPProgress(xp) {
    if (xp === undefined) {
      xp = window.RoutineQuest.Store.getProfile().xp || 0;
    }
    const currentLevel = getLevelForXP(xp);
    const xpForCurrentLevel = getXPForLevel(currentLevel);
    const xpForNextLevel = getXPForLevel(currentLevel + 1);
    const currentXP = xp - xpForCurrentLevel;
    const needed = xpForNextLevel - xpForCurrentLevel;
    const progressPercent = needed > 0 ? (currentXP / needed) * 100 : 100;

    return {
      currentLevel: currentLevel,
      currentXP: currentXP,
      xpForCurrentLevel: xpForCurrentLevel,
      xpForNextLevel: xpForNextLevel,
      progressPercent: Math.min(progressPercent, 100)
    };
  }

  /**
   * Add XP to the player's profile. Check for level-up.
   */
  function addXP(amount) {
    const Store = window.RoutineQuest.Store;
    const profile = Store.getProfile();
    const previousLevel = profile.level;
    const newXP = profile.xp + amount;
    const newLevel = getLevelForXP(newXP);
    const leveledUp = newLevel > previousLevel;

    Store.updateProfile({
      xp: newXP,
      level: newLevel
    });

    return {
      newXP: newXP,
      newLevel: newLevel,
      leveledUp: leveledUp,
      previousLevel: previousLevel
    };
  }

  // ─── Streak Management ────────────────────────────────────

  /**
   * Update the player's streak based on completion patterns.
   */
  function updateStreak() {
    const Store = window.RoutineQuest.Store;
    const profile = Store.getProfile();
    const today = Store.getTodayStr();

    // Check if the user completed something today
    const todayActivity = Store.getActivityForDate(today);
    const completedToday = todayActivity.length > 0;

    if (!completedToday) {
      return {
        currentStreak: profile.currentStreak,
        longestStreak: profile.longestStreak,
        isNewRecord: false
      };
    }

    let newStreak = 1;

    if (profile.lastCompletionDate) {
      const lastDate = new Date(profile.lastCompletionDate + 'T00:00:00');
      const todayDate = new Date(today + 'T00:00:00');
      const diffDays = Math.floor((todayDate - lastDate) / (1000 * 60 * 60 * 24));

      if (diffDays === 0) {
        // Same day — streak unchanged
        newStreak = profile.currentStreak || 1;
      } else if (diffDays === 1) {
        // Consecutive day
        newStreak = (profile.currentStreak || 0) + 1;
      } else {
        // Gap — reset to 1
        newStreak = 1;
      }
    }

    const isNewRecord = newStreak > profile.longestStreak;
    const newLongest = isNewRecord ? newStreak : profile.longestStreak;

    Store.updateProfile({
      currentStreak: newStreak,
      longestStreak: newLongest,
      lastCompletionDate: today
    });

    return {
      currentStreak: newStreak,
      longestStreak: newLongest,
      isNewRecord: isNewRecord
    };
  }

  // ─── Badge Checking ────────────────────────────────────────

  /**
   * Check all badges. Returns array of newly unlocked badges.
   */
  function checkBadges() {
    const Store = window.RoutineQuest.Store;
    const profile = Store.getProfile();
    const newlyUnlocked = [];

    for (const badge of BADGES) {
      if (profile.unlockedBadges.includes(badge.id)) {
        continue; // already unlocked
      }
      try {
        if (badge.condition(profile, Store)) {
          profile.unlockedBadges.push(badge.id);
          newlyUnlocked.push(badge);
        }
      } catch (e) {
        console.warn('[RoutineQuest.Gamification] Badge check error for', badge.id, e);
      }
    }

    if (newlyUnlocked.length > 0) {
      Store.updateProfile({ unlockedBadges: profile.unlockedBadges });
    }

    return newlyUnlocked;
  }

  // ─── Complete Routine (Orchestrator) ───────────────────────

  /**
   * Orchestrate routine completion: store update, XP, streak, badges.
   */
  function completeRoutine(routineId) {
    const Store = window.RoutineQuest.Store;

    // 1. Mark routine as complete in store
    const routine = Store.completeRoutine(routineId);
    if (!routine) return null;

    // 2. Award base XP
    let totalXPGained = XP_PER_ROUTINE;
    const xpResult = addXP(XP_PER_ROUTINE);

    // 3. Check if all daily routines are done → bonus XP
    const allDailyDone = isAllDailyCompleted();
    let bonusResult = null;
    if (allDailyDone) {
      totalXPGained += XP_BONUS_ALL_DAILY;
      bonusResult = addXP(XP_BONUS_ALL_DAILY);
    }

    // 4. Update streak
    const streakInfo = updateStreak();

    // 5. Check for new badges
    const newBadges = checkBadges();

    // Determine final level state
    const finalXPResult = bonusResult || xpResult;

    return {
      xpGained: totalXPGained,
      leveledUp: xpResult.leveledUp || (bonusResult && bonusResult.leveledUp),
      newLevel: finalXPResult.newLevel,
      newBadges: newBadges,
      allDailyDone: allDailyDone,
      streakInfo: streakInfo
    };
  }

  // ─── Helpers ───────────────────────────────────────────────

  function isAllDailyCompleted() {
    const Store = window.RoutineQuest.Store;
    const todayRoutines = Store.getTodaysRoutines();
    if (todayRoutines.length === 0) return false;
    const today = Store.getTodayStr();
    return todayRoutines.every(function (r) {
      return r.completedDates && r.completedDates.includes(today);
    });
  }

  function getAllBadges() {
    return BADGES;
  }

  function getBadgeById(id) {
    return BADGES.find(function (b) { return b.id === id; }) || null;
  }

  // ─── Public API ────────────────────────────────────────────

  return {
    // Constants (exposed for reference)
    XP_PER_ROUTINE: XP_PER_ROUTINE,
    XP_BONUS_ALL_DAILY: XP_BONUS_ALL_DAILY,
    XP_PER_LEVEL: XP_PER_LEVEL,

    // XP / Leveling
    getXPForLevel: getXPForLevel,
    getLevelForXP: getLevelForXP,
    getXPProgress: getXPProgress,
    addXP: addXP,

    // Core
    completeRoutine: completeRoutine,
    updateStreak: updateStreak,
    checkBadges: checkBadges,

    // Badges
    getAllBadges: getAllBadges,
    getBadgeById: getBadgeById,
    isAllDailyCompleted: isAllDailyCompleted
  };
})();
