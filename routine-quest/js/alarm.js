/**
 * RoutineQuest — Alarm Module
 * Handles alarm scheduling, sound playback via Web Audio API,
 * and the full-screen alarm modal with snooze/dismiss.
 */
window.RoutineQuest = window.RoutineQuest || {};

window.RoutineQuest.Alarm = (() => {
  const Store = () => window.RoutineQuest.Store;
  const Utils = () => window.RoutineQuest.Utils;

  let _scheduledAlarms = [];
  let _currentAudioElement = null;
  let _currentOscillator = null;
  let _currentGainNode = null;
  let _audioContext = null;
  let _alarmInterval = null;
  let _styleInjected = false;
  let _modalInjected = false;

  /* ------------------------------------------------------------------ */
  /*  Public API                                                        */
  /* ------------------------------------------------------------------ */

  function init() {
    _injectStyle();
    // Re-check alarms every 60 seconds for robustness
    _alarmInterval = setInterval(() => {
      scheduleAlarms();
    }, 60000);

    scheduleAlarms();
  }

  function scheduleAlarms() {
    clearAllAlarms();

    const todaysRoutines = Store().getTodaysRoutines();
    if (!todaysRoutines) return;

    const now = Date.now();

    todaysRoutines.forEach(routine => {
      if (!routine.alarmEnabled || !routine.time) return;

      const [h, m] = routine.time.split(':').map(Number);
      const target = new Date();
      target.setHours(h, m, 0, 0);
      const delay = target.getTime() - now;

      if (delay > 0) {
        const tid = setTimeout(() => {
          _showAlarmModal(routine);
        }, delay);
        _scheduledAlarms.push(tid);
      }
    });
  }

  function clearAllAlarms() {
    _scheduledAlarms.forEach(id => clearTimeout(id));
    _scheduledAlarms = [];
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Alarm Modal                                            */
  /* ------------------------------------------------------------------ */

  function _showAlarmModal(routine) {
    _injectModal();

    const formattedTime = Utils().formatTime
      ? Utils().formatTime(routine.time)
      : routine.time;

    document.getElementById('alarm-display-time').textContent = formattedTime;
    document.getElementById('alarm-routine-label').textContent = `${routine.emoji || '⏰'} ${routine.name}`;

    const modal = document.getElementById('alarm-modal');
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';

    // Play alarm sound
    _playAlarmSound(routine);

    // Bind actions (remove old listeners by cloning)
    const snoozeBtn = document.getElementById('alarm-snooze');
    const dismissBtn = document.getElementById('alarm-dismiss');

    const newSnooze = snoozeBtn.cloneNode(true);
    snoozeBtn.parentNode.replaceChild(newSnooze, snoozeBtn);

    const newDismiss = dismissBtn.cloneNode(true);
    dismissBtn.parentNode.replaceChild(newDismiss, dismissBtn);

    newSnooze.addEventListener('click', () => {
      _hideAlarmModal();
      _stopSound();
      // Snooze: re-trigger in 5 minutes
      const tid = setTimeout(() => {
        _showAlarmModal(routine);
      }, 5 * 60 * 1000);
      _scheduledAlarms.push(tid);
    });

    newDismiss.addEventListener('click', () => {
      _hideAlarmModal();
      _stopSound();
    });
  }

  function _hideAlarmModal() {
    const modal = document.getElementById('alarm-modal');
    if (modal) modal.classList.remove('active');
    document.body.style.overflow = '';
  }

  function _injectModal() {
    if (_modalInjected) return;
    _modalInjected = true;

    const html = `
    <div class="modal-overlay alarm-modal" id="alarm-modal">
      <div style="text-align:center;padding:40px">
        <div class="alarm-ring-animation">
          <span style="font-size:5rem">⏰</span>
        </div>
        <div class="alarm-time" id="alarm-display-time">07:30</div>
        <div id="alarm-routine-label" style="font-size:1.5rem;margin:16px 0">🏃 Morning Run</div>
        <div class="alarm-actions">
          <button class="btn btn-secondary" id="alarm-snooze">😴 Snooze 5min</button>
          <button class="btn btn-primary" id="alarm-dismiss">✅ Dismiss</button>
        </div>
      </div>
    </div>`;

    document.body.insertAdjacentHTML('beforeend', html);
  }

  function _injectStyle() {
    if (_styleInjected) return;
    _styleInjected = true;

    const style = document.createElement('style');
    style.textContent = `
      @keyframes alarmPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.2); }
      }
      .alarm-ring-animation {
        animation: alarmPulse 0.5s ease-in-out infinite;
        display: inline-block;
      }
      .alarm-modal.active {
        background: rgba(0, 0, 0, 0.85);
        backdrop-filter: blur(12px);
      }
      .alarm-time {
        font-size: 4rem;
        font-weight: 800;
        background: var(--gradient-primary, linear-gradient(135deg, #667eea, #764ba2));
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        background-clip: text;
        margin-top: 24px;
      }
      .alarm-actions {
        display: flex;
        gap: 16px;
        justify-content: center;
        margin-top: 32px;
      }
      .alarm-actions .btn {
        min-width: 160px;
        font-size: 1.1rem;
        padding: 14px 28px;
      }
    `;
    document.head.appendChild(style);
  }

  /* ------------------------------------------------------------------ */
  /*  Internal — Sound Playback                                         */
  /* ------------------------------------------------------------------ */

  function _getAudioContext() {
    if (!_audioContext) {
      _audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    // Resume if suspended (autoplay policy)
    if (_audioContext.state === 'suspended') {
      _audioContext.resume();
    }
    return _audioContext;
  }

  function _playAlarmSound(routine) {
    _stopSound();

    // Custom sound (base64 data URL)
    if (routine.customSound) {
      _currentAudioElement = new Audio(routine.customSound);
      _currentAudioElement.loop = true;
      _currentAudioElement.play().catch(() => {});
      return;
    }

    // Built-in sounds via Web Audio API
    const soundType = routine.alarmSound || 'default';

    switch (soundType) {
      case 'gentle':
        _playGentleAlarm();
        break;
      case 'energetic':
        _playEnergeticAlarm();
        break;
      case 'default':
      default:
        _playDefaultAlarm();
        break;
    }
  }

  function _playDefaultAlarm() {
    // Alternating tones: 440Hz and 554Hz
    const ctx = _getAudioContext();
    let isHighTone = false;

    function playTone() {
      if (!_audioContext) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = isHighTone ? 554 : 440;
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.4);

      isHighTone = !isHighTone;
    }

    playTone();
    _alarmInterval = setInterval(playTone, 600);
    // Store interval for cleanup
    _currentOscillator = { _interval: _alarmInterval };
  }

  function _playGentleAlarm() {
    // Soft low-frequency sine wave (220Hz) with slow fade in/out
    const ctx = _getAudioContext();

    function playCycle() {
      if (!_audioContext) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.value = 220;

      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 1.0);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 2.0);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 2.2);
    }

    playCycle();
    const interval = setInterval(playCycle, 2500);
    _currentOscillator = { _interval: interval };
  }

  function _playEnergeticAlarm() {
    // Fast beeping at 880Hz with short intervals
    const ctx = _getAudioContext();

    function playBeep() {
      if (!_audioContext) return;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'square';
      osc.frequency.value = 880;

      gain.gain.setValueAtTime(0.2, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.12);
    }

    playBeep();
    const interval = setInterval(playBeep, 200);
    // After 5 rapid beeps, pause for 1s, then repeat
    let count = 0;
    const patternInterval = setInterval(() => {
      count++;
      if (count % 5 === 0) {
        clearInterval(interval);
        setTimeout(() => {
          if (!_audioContext) return;
          _currentOscillator = {
            _interval: setInterval(playBeep, 200),
          };
        }, 800);
      }
    }, 200);

    _currentOscillator = { _interval: interval, _pattern: patternInterval };
  }

  function _stopSound() {
    // Stop HTML Audio element
    if (_currentAudioElement) {
      _currentAudioElement.pause();
      _currentAudioElement.currentTime = 0;
      _currentAudioElement = null;
    }

    // Stop Web Audio oscillator intervals
    if (_currentOscillator) {
      if (_currentOscillator._interval) clearInterval(_currentOscillator._interval);
      if (_currentOscillator._pattern) clearInterval(_currentOscillator._pattern);
      _currentOscillator = null;
    }

    // Also call Utils.stopAlarmSound if available
    if (Utils().stopAlarmSound) {
      Utils().stopAlarmSound();
    }
  }

  function playPreview(soundType, customSound) {
    _stopSound();
    
    if (soundType === 'custom') {
      if (customSound) {
        _currentAudioElement = new Audio(customSound);
        _currentAudioElement.loop = false;
        _currentAudioElement.play().catch(() => {});
      }
      return;
    }
    
    switch (soundType) {
      case 'gentle':
        _playGentleAlarm();
        break;
      case 'energetic':
        _playEnergeticAlarm();
        break;
      case 'default':
      default:
        _playDefaultAlarm();
        break;
    }
  }

  function stopPreview() {
    _stopSound();
  }

  /* ------------------------------------------------------------------ */
  /*  Module export                                                     */
  /* ------------------------------------------------------------------ */

  return {
    init,
    scheduleAlarms,
    clearAllAlarms,
    playPreview,
    stopPreview
  };
})();
