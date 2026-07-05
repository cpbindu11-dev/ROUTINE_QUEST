/**
 * RoutineQuest - Utils Module
 * Utility functions for formatting, animations, sounds, and UI helpers
 */
window.RoutineQuest = window.RoutineQuest || {};
window.RoutineQuest.Utils = (function () {
  'use strict';

  // ─── Audio Context (lazy) ─────────────────────────────────
  let _audioCtx = null;
  let _alarmOscillators = [];

  function _getAudioContext() {
    if (!_audioCtx) {
      _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (autoplay policy)
    if (_audioCtx.state === 'suspended') {
      _audioCtx.resume();
    }
    return _audioCtx;
  }

  // ─── Formatting ────────────────────────────────────────────

  function formatTime(timeStr, format) {
    if (!timeStr) return '';
    if (format === '24h') return timeStr;

    const [hStr, mStr] = timeStr.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr;
    const ampm = h >= 12 ? 'PM' : 'AM';
    if (h === 0) h = 12;
    else if (h > 12) h -= 12;
    return `${h}:${m} ${ampm}`;
  }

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

  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const DAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  function getDayName(index) {
    return DAY_NAMES[index] || '';
  }

  function getDayShort(index) {
    return DAY_SHORT[index] || '';
  }

  function getGreeting() {
    const hour = new Date().getHours();
    if (hour >= 5 && hour <= 11) return 'Good Morning';
    if (hour >= 12 && hour <= 16) return 'Good Afternoon';
    return 'Good Evening';
  }

  // ─── Motivational Quotes ──────────────────────────────────

  const QUOTES = [
    "Success is the sum of small efforts, repeated day in and day out.",
    "We are what we repeatedly do. Excellence, then, is not an act, but a habit.",
    "The secret of your future is hidden in your daily routine.",
    "Motivation is what gets you started. Habit is what keeps you going.",
    "Small daily improvements over time lead to stunning results.",
    "You'll never change your life until you change something you do daily.",
    "Discipline is the bridge between goals and accomplishment.",
    "Every day is a new chance to build the life you want.",
    "Consistency is the key to achieving and maintaining momentum.",
    "Don't watch the clock; do what it does. Keep going.",
    "A routine is not a prison, but the path to freedom.",
    "Champions don't do extraordinary things. They do ordinary things extraordinarily well.",
    "Your habits shape your identity, and your identity shapes your habits.",
    "The only way to do great work is to love what you do daily.",
    "Start where you are. Use what you have. Do what you can.",
    "One percent better every day compounds into something extraordinary.",
    "It's not about perfect. It's about effort. And when you bring that effort every single day, that's where transformation happens.",
    "The chains of habit are too light to be felt until they are too heavy to be broken.",
    "Good habits formed at youth make all the difference.",
    "First forget inspiration. Habit is more dependable.",
    "The difference between who you are and who you want to be is what you do.",
    "Routine, in an intelligent man, is a sign of ambition.",
    "Drop by drop is the water pot filled. Likewise, the wise one, gathering it little by little, fills oneself with good."
  ];

  function getMotivationalQuote() {
    return QUOTES[Math.floor(Math.random() * QUOTES.length)];
  }

  // ─── Toast Notifications ──────────────────────────────────

  function showToast(message, type) {
    type = type || 'info';

    let container = document.querySelector('.toast-container');
    if (!container) {
      container = document.createElement('div');
      container.className = 'toast-container';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type} slideInToast`;
    toast.textContent = message;

    container.appendChild(toast);

    setTimeout(function () {
      toast.classList.add('toast-exit');
      setTimeout(function () {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 400);
    }, 3000);
  }

  // ─── Confetti ─────────────────────────────────────────────

  function showConfetti(duration) {
    duration = duration || 3000;

    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    canvas.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:99999;';
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext('2d');
    const COLORS = [
      '#FF6B6B', '#FECA57', '#48DBFB', '#FF9FF3',
      '#54A0FF', '#5F27CD', '#01A3A4', '#F368E0',
      '#FF6348', '#7BED9F', '#70A1FF', '#FFA502'
    ];

    const particles = [];
    for (let i = 0; i < 150; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height - canvas.height,
        w: Math.random() * 10 + 5,
        h: Math.random() * 6 + 3,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        vx: (Math.random() - 0.5) * 4,
        vy: Math.random() * 3 + 2,
        rotation: Math.random() * 360,
        rotationSpeed: (Math.random() - 0.5) * 10,
        opacity: 1
      });
    }

    const startTime = performance.now();
    let animId;

    function animate(now) {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const fadeFactor = elapsed > duration - 500
        ? Math.max(0, 1 - (elapsed - (duration - 500)) / 500)
        : 1;

      for (const p of particles) {
        p.x += p.vx;
        p.vy += 0.05; // gravity
        p.vx += (Math.random() - 0.5) * 0.2; // wind
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        p.opacity = fadeFactor;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.globalAlpha = p.opacity;
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }

      if (elapsed < duration) {
        animId = requestAnimationFrame(animate);
      } else {
        if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
      }
    }

    animId = requestAnimationFrame(animate);

    // Safety cleanup
    setTimeout(function () {
      cancelAnimationFrame(animId);
      if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    }, duration + 200);
  }

  // ─── Emoji Burst ──────────────────────────────────────────

  function showEmojiBurst(emojis, targetElement) {
    if (!targetElement) return;

    const rect = targetElement.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;

    for (let i = 0; i < 12; i++) {
      const emoji = emojis[i % emojis.length];
      const el = document.createElement('span');
      el.textContent = emoji;
      el.style.cssText =
        'position:fixed;pointer-events:none;font-size:24px;z-index:99999;' +
        'transition:none;will-change:transform,opacity;';
      el.style.left = centerX + 'px';
      el.style.top = centerY + 'px';

      document.body.appendChild(el);

      const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.5;
      const distance = 60 + Math.random() * 80;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance - 30;
      const delay = Math.random() * 200;
      const duration = 800 + Math.random() * 400;

      el.style.animation = 'none'; // reset
      el.animate(
        [
          { transform: 'translate(0, 0) scale(0.5)', opacity: 1, offset: 0 },
          { transform: `translate(${tx}px, ${ty}px) scale(1.2)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${tx * 1.2}px, ${ty + 40}px) scale(0.6)`, opacity: 0, offset: 1 }
        ],
        {
          duration: duration,
          delay: delay,
          easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)',
          fill: 'forwards'
        }
      ).onfinish = function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      };
    }
  }

  // ─── Level-Up Animation ───────────────────────────────────

  function showLevelUpAnimation(level) {
    const overlay = document.createElement('div');
    overlay.className = 'level-up-overlay';
    overlay.innerHTML =
      '<div class="level-up-content">' +
      '<div class="level-up-label">LEVEL UP!</div>' +
      '<div class="level-up-number">' + level + '</div>' +
      '<div class="level-up-subtitle">Keep going, champion!</div>' +
      '</div>';

    overlay.style.cssText =
      'position:fixed;top:0;left:0;width:100%;height:100%;' +
      'display:flex;align-items:center;justify-content:center;' +
      'background:rgba(0,0,0,0.7);z-index:100000;' +
      'animation:fadeIn 0.3s ease;';

    const content = overlay.querySelector('.level-up-content');
    content.style.cssText =
      'text-align:center;animation:scaleIn 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275);';

    const label = overlay.querySelector('.level-up-label');
    label.style.cssText =
      'font-size:1.2rem;letter-spacing:4px;color:#FECA57;margin-bottom:8px;' +
      'font-weight:700;text-shadow:0 0 20px rgba(254,202,87,0.5);';

    const numEl = overlay.querySelector('.level-up-number');
    numEl.style.cssText =
      'font-size:5rem;font-weight:900;' +
      'background:linear-gradient(135deg, #FECA57 0%, #FF9F43 50%, #FFD700 100%);' +
      '-webkit-background-clip:text;-webkit-text-fill-color:transparent;' +
      'background-clip:text;' +
      'text-shadow:none;filter:drop-shadow(0 0 30px rgba(255,215,0,0.4));';

    const subtitle = overlay.querySelector('.level-up-subtitle');
    subtitle.style.cssText =
      'font-size:1rem;color:rgba(255,255,255,0.7);margin-top:8px;';

    document.body.appendChild(overlay);

    // Play level-up sound
    playSound('levelup');

    // Fade out and remove
    setTimeout(function () {
      overlay.style.animation = 'fadeOut 0.5s ease forwards';
      setTimeout(function () {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 500);
    }, 2500);
  }

  // ─── Sound Effects (Web Audio API) ────────────────────────

  function _playNote(ctx, freq, startTime, duration, gainValue, type) {
    type = type || 'sine';
    gainValue = gainValue !== undefined ? gainValue : 0.15;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(gainValue, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);

    return osc;
  }

  function playSound(type) {
    try {
      const ctx = _getAudioContext();
      const now = ctx.currentTime;

      switch (type) {
        case 'complete': {
          // Two ascending pleasant notes: C5 (523 Hz), E5 (659 Hz)
          _playNote(ctx, 523.25, now, 0.1, 0.15, 'sine');
          _playNote(ctx, 659.25, now + 0.1, 0.1, 0.15, 'sine');
          break;
        }
        case 'levelup': {
          // Ascending arpeggio: C4, E4, G4, C5
          _playNote(ctx, 261.63, now, 0.1, 0.12, 'sine');
          _playNote(ctx, 329.63, now + 0.1, 0.1, 0.12, 'sine');
          _playNote(ctx, 392.0, now + 0.2, 0.1, 0.12, 'sine');
          _playNote(ctx, 523.25, now + 0.3, 0.2, 0.15, 'sine');
          break;
        }
        case 'badge': {
          // Sparkle: high frequency short burst
          _playNote(ctx, 1200, now, 0.05, 0.08, 'sine');
          _playNote(ctx, 1800, now + 0.05, 0.05, 0.08, 'sine');
          _playNote(ctx, 2400, now + 0.1, 0.08, 0.06, 'sine');
          break;
        }
        case 'alarm': {
          // Repeating pattern of two alternating tones, 500ms each
          const osc1 = ctx.createOscillator();
          const osc2 = ctx.createOscillator();
          const gain1 = ctx.createGain();
          const gain2 = ctx.createGain();

          osc1.type = 'square';
          osc1.frequency.setValueAtTime(880, now);
          osc2.type = 'square';
          osc2.frequency.setValueAtTime(660, now);

          osc1.connect(gain1);
          osc2.connect(gain2);
          gain1.connect(ctx.destination);
          gain2.connect(ctx.destination);

          // Alternate volumes to create the alarm pattern
          const totalDuration = 10; // 10 seconds max
          for (let t = 0; t < totalDuration; t += 1) {
            gain1.gain.setValueAtTime(0.15, now + t);
            gain1.gain.setValueAtTime(0, now + t + 0.5);
            gain2.gain.setValueAtTime(0, now + t);
            gain2.gain.setValueAtTime(0.15, now + t + 0.5);
          }

          osc1.start(now);
          osc2.start(now);
          osc1.stop(now + totalDuration);
          osc2.stop(now + totalDuration);

          _alarmOscillators.push(osc1, osc2);

          // Cleanup references when done
          osc1.onended = function () {
            _alarmOscillators = _alarmOscillators.filter(o => o !== osc1);
          };
          osc2.onended = function () {
            _alarmOscillators = _alarmOscillators.filter(o => o !== osc2);
          };
          break;
        }
      }
    } catch (e) {
      console.warn('[RoutineQuest.Utils] Sound playback failed:', e);
    }
  }

  function stopAlarmSound() {
    for (const osc of _alarmOscillators) {
      try {
        osc.stop();
      } catch (e) {
        // Already stopped
      }
    }
    _alarmOscillators = [];
  }

  // ─── Number Formatting ────────────────────────────────────

  function formatNumber(num) {
    if (num == null) return '0';
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // ─── Debounce ─────────────────────────────────────────────

  function debounce(fn, ms) {
    let timer;
    return function () {
      const context = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(function () {
        fn.apply(context, args);
      }, ms);
    };
  }

  // ─── Animate Value ────────────────────────────────────────

  function animateValue(element, start, end, duration) {
    if (!element) return;
    duration = duration || 1000;

    const startTime = performance.now();

    function update(now) {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      // Ease-out quad
      const eased = 1 - (1 - progress) * (1 - progress);
      const current = Math.floor(start + (end - start) * eased);
      element.textContent = formatNumber(current);

      if (progress < 1) {
        requestAnimationFrame(update);
      }
    }

    requestAnimationFrame(update);
  }

  // ─── Relative Date ────────────────────────────────────────

  function getRelativeDate(dateStr) {
    if (!dateStr) return '';
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(dateStr + 'T00:00:00');
    const diff = Math.floor((today - target) / (1000 * 60 * 60 * 24));

    if (diff === 0) return 'Today';
    if (diff === 1) return 'Yesterday';
    if (diff > 1 && diff < 7) return diff + ' days ago';
    if (diff === 7) return '1 week ago';
    if (diff < 30) return Math.floor(diff / 7) + ' weeks ago';
    if (diff < 365) return Math.floor(diff / 30) + ' months ago';
    return Math.floor(diff / 365) + ' years ago';
  }

  // ─── Hex to RGBA ──────────────────────────────────────────

  function hexToRgba(hex, alpha) {
    if (!hex) return 'rgba(0,0,0,1)';
    alpha = alpha !== undefined ? alpha : 1;

    let h = hex.replace('#', '');
    if (h.length === 3) {
      h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    }

    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);

    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  // ─── Public API ───────────────────────────────────────────

  return {
    formatTime,
    generateId,
    getTodayStr,
    getDayName,
    getDayShort,
    getGreeting,
    getMotivationalQuote,
    showToast,
    showConfetti,
    showEmojiBurst,
    showLevelUpAnimation,
    playSound,
    stopAlarmSound,
    formatNumber,
    debounce,
    animateValue,
    getRelativeDate,
    hexToRgba
  };
})();
