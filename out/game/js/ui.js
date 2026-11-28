/* Gravitopia — HUD, title, pause and result screens. */
(function () {
  const GV = (window.GV = window.GV || {});

  const UI = {
    hearts: [],
    shardCount: null,
    gravLabel: null,
    gravArrow: null,
    gravityEl: null,
    hotbar: null,
    blockName: null,
    toolbar: null,
    toolName: null,
    toolSlots: [],
    toolIndex: 0,
    hintBtn: null,
    hintLabel: null,
    musicBtn: null,
    musicLabel: null,
    toastEl: null,
    toastTimer: 0,
    selected: 0,
    hotbarSlots: [],
    _hintCooldown: -1,
    _musicOn: null,

    init: function (handlers) {
      this.handlers = handlers || {};
      this.heartWrap = document.getElementById('hearts');
      this.hearts = Array.from(document.querySelectorAll('#hearts .heart'));
      this.shardCount = document.getElementById('shardCount');
      this.gravLabel = document.getElementById('gravLabel');
      this.gravArrow = document.getElementById('gravArrow');
      this.gravityEl = document.getElementById('gravity');
      this.hotbar = document.getElementById('hotbar');
      this.blockName = document.getElementById('blockName');
      this.toolbar = document.getElementById('toolbar');
      this.toolName = document.getElementById('toolName');
      this.hintBtn = document.getElementById('hintBtn');
      this.hintLabel = document.getElementById('hintLabel');
      this.musicBtn = document.getElementById('musicBtn');
      this.musicLabel = document.getElementById('musicLabel');
      this.toastEl = document.getElementById('toast');
      this.hud = document.getElementById('hud');
      this.title = document.getElementById('title');
      this.pause = document.getElementById('pause');
      this.result = document.getElementById('result');
      this.flashEl = document.getElementById('flash');
      this.resultEyebrow = document.getElementById('resultEyebrow');
      this.resultTitle = document.getElementById('resultTitle');
      this.resultText = document.getElementById('resultText');

      this.buildHotbar();
      this.buildToolbar();

      const startBtn = document.getElementById('startBtn');
      const resumeBtn = document.getElementById('resumeBtn');
      const againBtn = document.getElementById('againBtn');
      if (startBtn) startBtn.addEventListener('click', () => this.handlers.onStart && this.handlers.onStart());
      if (resumeBtn) resumeBtn.addEventListener('click', () => this.handlers.onResume && this.handlers.onResume());
      if (againBtn) againBtn.addEventListener('click', () => this.handlers.onRestart && this.handlers.onRestart());
      if (this.hintBtn) this.hintBtn.addEventListener('click', () => this.handlers.onHint && this.handlers.onHint());
      if (this.musicBtn) this.musicBtn.addEventListener('click', () => this.handlers.onMusic && this.handlers.onMusic());
      this.setHintCooldown(0);
      this.setMusic(true);
    },

    buildHotbar: function () {
      if (!this.hotbar) return;
      this.hotbar.innerHTML = '';
      this.hotbarSlots = [];
      GV.HOTBAR.forEach((id, i) => {
        const def = GV.BLOCKS[id];
        const slot = document.createElement('div');
        slot.className = 'slot' + (i === 0 ? ' sel' : '');
        slot.title = def.name;
        const url = GV.Textures.tileURL(def.top);
        if (url) slot.style.backgroundImage = 'url(' + url + ')';
        this.hotbar.appendChild(slot);
        this.hotbarSlots.push(slot);
      });
      this.setSelected(0);
    },

    setSelected: function (index) {
      if (index < 0 || index >= GV.HOTBAR.length) return;
      this.selected = index;
      this.hotbarSlots.forEach((el, i) => el.classList.toggle('sel', i === index));
      const def = GV.BLOCKS[GV.HOTBAR[index]];
      if (this.blockName) this.blockName.textContent = def.name;
    },

    selectedBlock: function () { return GV.HOTBAR[this.selected]; },

    buildToolbar: function () {
      if (!this.toolbar || !GV.TOOLS) return;
      this.toolbar.innerHTML = '';
      this.toolSlots = [];
      GV.TOOLS.forEach((tool, i) => {
        const slot = document.createElement('div');
        slot.className = 'slot tool-slot' + (i === 0 ? ' sel' : '');
        slot.title = tool.name + ' (key ' + (i + 1) + ')';
        const img = document.createElement('img');
        img.src = GV.drawToolIcon(tool.id);
        img.alt = tool.name;
        img.draggable = false;
        slot.appendChild(img);
        const num = document.createElement('span');
        num.className = 'num';
        num.textContent = String(i + 1);
        slot.appendChild(num);
        slot.addEventListener('click', () => this.setSelectedTool(i));
        this.toolbar.appendChild(slot);
        this.toolSlots.push(slot);
      });
      this.setSelectedTool(0);
    },

    setSelectedTool: function (index) {
      if (!GV.TOOLS || index < 0 || index >= GV.TOOLS.length) return;
      this.toolIndex = index;
      this.toolSlots.forEach((el, i) => el.classList.toggle('sel', i === index));
      if (this.toolName) this.toolName.textContent = GV.TOOLS[index].name;
    },

    selectedTool: function () { return GV.TOOLS[this.toolIndex]; },

    setHintCooldown: function (seconds) {
      const sec = Math.max(0, Math.round(seconds * 10) / 10);
      if (sec === this._hintCooldown) return;
      this._hintCooldown = sec;
      if (!this.hintBtn) return;
      this.hintBtn.classList.toggle('cooling', sec > 0);
      if (this.hintLabel) this.hintLabel.textContent = sec > 0 ? 'Hint ' + Math.ceil(sec) + 's' : 'Hint';
    },

    setMusic: function (on) {
      if (this._musicOn === on) return;
      this._musicOn = on;
      if (this.musicBtn) {
        this.musicBtn.classList.toggle('off', !on);
        this.musicBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      if (this.musicLabel) this.musicLabel.textContent = on ? 'Music' : 'Muted';
    },

    setHearts: function (n) {
      this.hearts.forEach((h, i) => {
        const lost = i >= n;
        const wasLost = h.classList.contains('lost');
        h.classList.toggle('lost', lost);
        if (wasLost && !lost) {
          h.classList.remove('pulse');
          void h.offsetWidth;
          h.classList.add('pulse');
        }
      });
    },

    setShards: function (n, animate) {
      if (this.shardCount) this.shardCount.textContent = String(n);
      if (animate) {
        const el = document.getElementById('shards');
        if (el) {
          el.classList.remove('bump');
          void el.offsetWidth;
          el.classList.add('bump');
        }
      }
    },

    setGravity: function (upward) {
      if (!this.gravityEl) return;
      this.gravityEl.classList.toggle('up', upward);
      this.gravityEl.classList.toggle('down', !upward);
      this.gravLabel.textContent = upward ? 'UP' : 'DOWN';
      this.gravArrow.textContent = upward ? '↑' : '↓';
    },

    toast: function (text, ms) {
      if (!this.toastEl) return;
      this.toastEl.textContent = text;
      this.toastEl.classList.add('show');
      clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => {
        this.toastEl.classList.remove('show');
      }, ms || 2200);
    },

    showHud: function (show) {
      if (this.hud) this.hud.classList.toggle('hidden', !show);
    },
    showTitle: function (show) {
      if (this.title) this.title.classList.toggle('hidden', !show);
    },
    showPause: function (show) {
      if (this.pause) this.pause.classList.toggle('hidden', !show);
    },

    showResult: function (won, shardTotal) {
      if (!this.result) return;
      this.result.classList.remove('hidden');
      const again = document.getElementById('againBtn');
      if (again) again.textContent = won ? 'Play Again' : 'Restart';
      if (won) {
        this.resultEyebrow.textContent = 'Victory · every shard is home';
        this.resultTitle.textContent = 'The Sky Is Yours';
        this.resultText.innerHTML = 'You gathered all <strong>10 glowshards</strong> from the floating isles — topside, underside and everywhere the light fell. Gravitopia is alight again.';
      } else {
        this.resultEyebrow.textContent = 'The void takes its due';
        this.resultTitle.textContent = 'Game Over';
        this.resultText.innerHTML = 'Three hearts spent. The isles keep drifting, and <strong>' + (shardTotal || 0) + ' of 10 glowshards</strong> are still out there in the pastel dark. Try again.';
      }
    },

    hideResult: function () {
      if (this.result) this.result.classList.add('hidden');
    },

    flashFlip: function () {
      if (!this.flashEl) return;
      this.flashEl.classList.remove('hurt');
      this.flashEl.classList.add('on');
      setTimeout(() => this.flashEl.classList.remove('on'), 220);
    },

    flashHurt: function () {
      if (!this.flashEl) return;
      this.flashEl.classList.add('hurt', 'on');
      setTimeout(() => this.flashEl.classList.remove('on', 'hurt'), 320);
    }
  };

  GV.UI = UI;
})();
