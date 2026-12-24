// js/components/player-scoreboard.js: Component to display pips and score for players

class PlayerScoreboard extends HTMLElement {
  constructor() {
    super();
    this._colorIndex = 0;
  }

  static get observedAttributes() {
    return ['theme', 'pip', 'score', 'player', 'align', 'label', 'player-name'];
  }

  connectedCallback() {
    this.renderAll();
  }

  /**
   * Handle dynamic attribute updates.
   * @param {string} name
   * @param {string} oldValue
   * @param {string} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue) return;
    const player = this.getAttribute('player') || 'black';

    if (name === 'pip') {
      const el = this.querySelector(`#pip-${player}`);
      if (el) el.textContent = newValue;
      else this.renderAll();
    } else if (name === 'score') {
      const el = this.querySelector(`#score-${player}`);
      if (el) el.textContent = newValue;
      else this.renderAll();
    } else if (name === 'label') {
      const el = this.querySelector(`#label-${player}`);
      if (el) el.textContent = `${newValue}:`;
      else this.renderAll();
    } else if (name === 'theme') {
      const panel = this.querySelector('.scoreboard-panel');
      if (panel) panel.classList.toggle('card', newValue === 'card');
      else this.renderAll();
    } else if (name === 'player-name') {
      const el = this.querySelector(`#name-${player}`);
      if (el) el.textContent = newValue || this._defaultPlayerName(player);
      else this.renderAll();
    } else if (name === 'player' || name === 'align') {
      this.renderAll();
    }
  }

  renderAll() {
    const player = this.getAttribute('player') || 'black';
    const pip = this.getAttribute('pip') || '167';
    const score = this.getAttribute('score') || '0';
    const align = this.getAttribute('align') || 'left';
    const theme = this.getAttribute('theme') || 'floating';
    const label = this.getAttribute('label') || 'Score';
    const playerName = this.getAttribute('player-name') || this._defaultPlayerName(player);

    this.render(player, pip, score, align, theme, label, playerName);
    this._applyCheckerColor(player);
    this._bindBadgeEvents();
    this._bindNameEvents();
  }

  /**
   * @param {string} player
   * @param {string} pip
   * @param {string} score
   * @param {string} align
   * @param {string} theme
   * @param {string} label
   * @param {string} playerName
   */
  render(player, pip, score, align, theme, label, playerName) {
    this.innerHTML = `
      <div class="scoreboard-panel ${align} ${theme}">
        <div class="player-badge" role="button" tabIndex="0"
          aria-label="Cycle ${playerName} checker color">
          <div class="mini-checker ${player}"></div>
        </div>
        <div class="player-details">
          <div
            class="player-name"
            id="name-${player}"
            role="button"
            tabIndex="0"
            title="Edit name: ${playerName}"
            aria-label="Edit name: ${playerName}"
          >
            ${playerName}
          </div>
          <div class="score-info">
            <span class="score-label">Pips:</span>
            <span class="pip-count" id="pip-${player}">${pip}</span>
            <span class="score-label" id="label-${player}">${label}:</span>
            <span class="score-count" id="score-${player}">${score}</span>
          </div>
        </div>
      </div>
      <style>${this._styles()}</style>
    `;
  }

  /**
   * Public method to update pips and score dynamically.
   * @param {number} pipCount
   * @param {number} scoreCount
   */
  updateStatus(pipCount, scoreCount) {
    const player = this.getAttribute('player');
    const pipEl = this.querySelector(`#pip-${player}`);
    const scoreEl = this.querySelector(`#score-${player}`);
    if (pipEl) pipEl.textContent = String(pipCount);
    if (scoreEl) scoreEl.textContent = String(scoreCount);
  }

  /**
   * @param {string} player 
   * @returns {string}
   */
  _defaultPlayerName(player) {
    return player === 'black' ? 'Player 1' : 'Player 2';
  }

  _bindBadgeEvents() {
    const badgeEl = /** @type {HTMLElement | null} */
      (this.querySelector('.player-badge'));
    if (!badgeEl) return;

    badgeEl.addEventListener('click', (event) => {
      event.stopPropagation();
      const currentPlayer = this.getAttribute('player') || 'black';
      const palette = CHECKER_THEMES[currentPlayer === 'black' ? 'black' : 'white'];
      this._colorIndex = (this._colorIndex + 1) % palette.length;
      this._applyCheckerColor(currentPlayer);
    });

    badgeEl.addEventListener('keydown', (event) => {
      const ke = /** @type {KeyboardEvent} */ (event);
      if (ke.key === 'Enter' || ke.key === ' ') {
        ke.preventDefault();
        badgeEl.click();
      }
    });
  }

  _bindNameEvents() {
    const nameEl = /** @type {HTMLElement | null} */
      (this.querySelector('.player-name'));
    if (!nameEl) return;

    const dispatchRename = (/** @type {Event} */ event) => {
      event.stopPropagation();
      const player = this.getAttribute('player') || 'black';
      const currentName =
        this.getAttribute('player-name') || this._defaultPlayerName(player);

      this.dispatchEvent(
        new CustomEvent('player-rename-request', {
          bubbles: true,
          composed: true,
          detail: { player, currentName }
        })
      );
    };

    nameEl.addEventListener('click', dispatchRename);
    nameEl.addEventListener('keydown', (event) => {
      const ke = /** @type {KeyboardEvent} */ (event);
      if (ke.key === 'Enter' || ke.key === ' ') {
        ke.preventDefault();
        dispatchRename(ke);
      }
    });
  }

  /**
   * Cycle checker color palette for the given player and sync CSS variables.
   * @param {string} player
   */
  _applyCheckerColor(player) {
    const normalizedPlayer = player === 'black' ? 'black' : 'white';
    const palette = CHECKER_THEMES[normalizedPlayer];
    const current = palette[this._colorIndex % palette.length];
    const rootStyle = document.documentElement.style;
    const hasRelief = Boolean(current.relief);
    const reliefHref =
      new URL('../../assets/pieces/checker-relief.svg', import.meta.url).href;
    const reliefUrl = hasRelief ? `url("${reliefHref}")` : 'none';

    rootStyle.setProperty(`--checker-${normalizedPlayer}-bg`, current.boardBg);
    rootStyle.setProperty(`--checker-${normalizedPlayer}-border`, current.boardBorder);
    rootStyle.setProperty(`--checker-${normalizedPlayer}-inset`, current.boardInset);
    rootStyle.setProperty(`--checker-${normalizedPlayer}-relief`, reliefUrl);

    rootStyle.setProperty(`--die-${normalizedPlayer}-bg`, current.dieBg);
    rootStyle.setProperty(`--die-${normalizedPlayer}-border`, current.dieBorder);
    rootStyle.setProperty(`--die-${normalizedPlayer}-pip`, current.diePip);
    rootStyle.setProperty(`--die-${normalizedPlayer}-text`, current.dieText);

    const miniEl = /** @type {HTMLElement | null} */
      (this.querySelector('.mini-checker'));
    if (miniEl) {
      miniEl.style.background = hasRelief
        ? `${reliefUrl} center / 100% 100% no-repeat, ${current.miniBg}`
        : current.miniBg;
      miniEl.style.backgroundPosition = 'center';
      miniEl.style.backgroundSize = '100% 100%';
      miniEl.style.backgroundRepeat = 'no-repeat';
      miniEl.style.borderColor = current.miniBorder;
    }

    const badgeEl = this.querySelector('.player-badge');
    if (badgeEl) {
      badgeEl.setAttribute('title', current.name.charAt(0).toUpperCase()
        + current.name.slice(1));
    }

    const panel = /** @type {HTMLElement | null} */
      (this.querySelector('.scoreboard-panel'));
    if (panel) {
      if (current.nameColor) {
        panel.style.setProperty('--checker-accent-color', current.nameColor);
      } else {
        panel.style.removeProperty('--checker-accent-color');
      }
    }
  }

  _styles() {
    return `
      .scoreboard-panel[style*="--checker-accent-color"] .player-name,
      .scoreboard-panel[style*="--checker-accent-color"] .score-info {
        color: var(--checker-accent-color);
      }

      .scoreboard-panel {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 14px;
        width: 185px;
        height: 80px;
        background: rgba(255, 255, 255, 0.04);
        border: 2px solid rgba(255, 255, 255, 0.12);
        border-radius: 12px;
        padding: 12px;
        font-size: 1rem;
        color: #d4d4d4;
        box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.3);
        box-sizing: border-box;
      }

      .scoreboard-panel.card {
        background: #4a3728;
        border: 2px solid #2d2016;
        box-shadow:
          0 4px 10px rgba(0, 0, 0, 0.5),
          inset 0 1px 2px rgba(255, 255, 255, 0.1);
        color: #f1d779;
      }

      .scoreboard-panel.left { margin-left: -5px; text-align: left; }
      .scoreboard-panel.right { margin-right: -5px; text-align: right; }

      .mini-checker {
        width: 45px;
        height: 45px;
        flex-shrink: 0;
        border-radius: 50%;
        box-shadow:
          0 2px 4px rgba(0, 0, 0, 0.5),
          inset 0 2px 3px rgba(255, 255, 255, 0.2);
      }

      .mini-checker.black {
        background: radial-gradient(
          circle at 35% 35%, #555 0%, #111 60%, #000 100%
        );
        border: 1px solid #000;
      }

      .mini-checker.white {
        background: radial-gradient(
          circle at 35% 35%, #ffffff 0%, #d1d1d1 60%, #8a8a8a 100%
        );
        border: 1px solid #666;
      }

      .player-badge, .mini-checker { cursor: pointer; }
      .player-badge:hover .mini-checker, .mini-checker:hover {
        transform: scale(1.06);
        transition: transform 0.15s ease;
      }

      .player-details {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: left;
        min-width: 0;
        flex: 1;
      }

      .player-name {
        width: 100%;
        font-family: inherit;
        font-size: 1.2rem;
        font-weight: 600;
        line-height: 1.2;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        margin-bottom: 2px;
        cursor: pointer;
      }

      .player-name:hover,
      .player-name:focus-visible {
        text-decoration: underline;
        text-underline-offset: 3px;
        outline: none;
      }

      .score-info {
        display: grid;
        grid-template-columns: 54px 44px;
        row-gap: 1px;
        column-gap: 3px;
        align-items: center;
        line-height: 1.3;
        font-weight: 600;
        text-align: left;
      }

      .pip-count, .score-count {
        text-align: left;
        font-variant-numeric: tabular-nums;
      }

      .score-count { padding-left: 2px; }
    `;
  }
}

const CHECKER_THEMES = {
  black: [
    {
      name: 'default',
      relief: false,
      nameColor: null,
      boardBg: '#1c1c1c',
      boardBorder: '#111111',
      boardInset: 'inset 0 3px 4px rgba(255, 255, 255, 0.15)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #555 0%, #111 60%, #000 100%
      )`,
      miniBorder: '#000',
      dieBg: '#1e1e1e',
      dieBorder: '#111111',
      diePip: '#fbfbfb',
      dieText: '#fbfbfb'
    },
    {
      name: 'cobalt',
      relief: true,
      nameColor: '#7eb2ff',
      boardBg: '#1e4b8a',
      boardBorder: '#122f59',
      boardInset: 'inset 0 3px 4px rgba(255, 255, 255, 0.2)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #4a7ec7 0%, #1e4b8a 65%, #10284d 100%
      )`,
      miniBorder: '#0d2140',
      dieBg: '#1e4b8a',
      dieBorder: '#122f59',
      diePip: '#f4f7fb',
      dieText: '#f4f7fb'
    },
    {
      name: 'burgundy',
      relief: true,
      nameColor: '#e5737b',
      boardBg: '#7c2329',
      boardBorder: '#4e1317',
      boardInset: 'inset 0 3px 4px rgba(255, 255, 255, 0.18)',
      miniBg:`radial-gradient(
        circle at 35% 35%, #b5454d 0%, #7c2329 65%, #420f13 100%
      )`,
      miniBorder: '#380c10',
      dieBg: '#7c2329',
      dieBorder: '#4e1317',
      diePip: '#fbf5f5',
      dieText: '#fbf5f5'
    },
    {
      name: 'default (w/relief)',
      relief: true,
      nameColor: null,
      boardBg: '#1c1c1c',
      boardBorder: '#111111',
      boardInset: 'inset 0 3px 4px rgba(255, 255, 255, 0.15)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #555 0%, #111 60%, #000 100%
      )`,
      miniBorder: '#000',
      dieBg: '#1c1c1c',
      dieBorder: '#111111',
      diePip: '#ffffff',
      dieText: '#ffffff'
    }
  ],
  white: [
    {
      name: 'default',
      relief: false,
      nameColor: null,
      boardBg: '#fbfbfb',
      boardBorder: '#d4d4d4',
      boardInset: 'inset 0 -3px 4px rgba(0, 0, 0, 0.2)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #ffffff 0%, #d1d1d1 60%, #8a8a8a 100%
      )`,
      miniBorder: '#666',
      dieBg: '#fbfbfb',
      dieBorder: '#cccccc',
      diePip: '#222222',
      dieText: '#222222'
    },
    {
      name: 'jade',
      relief: true,
      nameColor: '#6fd1a6',
      boardBg: '#2f6f54',
      boardBorder: '#1c4735',
      boardInset: 'inset 0 3px 4px rgba(255, 255, 255, 0.18)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #58a383 0%, #2f6f54 65%, #173b2c 100%
      )`,
      miniBorder: '#123023',
      dieBg: '#2f6f54',
      dieBorder: '#1c4735',
      diePip: '#f3faf6',
      dieText: '#f3faf6'
    },
    {
      name: 'brass',
      relief: true,
      nameColor: '#e6c675',
      boardBg: '#e6c675',
      boardBorder: '#9c7d32',
      boardInset: 'inset 0 3px 4px rgba(255, 255, 255, 0.25)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #fae4a8 0%, #e6c675 65%, #8f7129 100%
      )`,
      miniBorder: '#7a6021',
      dieBg: '#e6c675',
      dieBorder: '#9c7d32',
      diePip: '#2b2108',
      dieText: '#2b2108'
    },
    {
      name: 'default (w/relief)',
      relief: true,
      nameColor: null,
      boardBg: '#fbfbfb',
      boardBorder: '#d4d4d4',
      boardInset: 'inset 0 -3px 4px rgba(0, 0, 0, 0.2)',
      miniBg: `radial-gradient(
        circle at 35% 35%, #ffffff 0%, #d1d1d1 60%, #8a8a8a 100%
      )`,
      miniBorder: '#666',
      dieBg: '#fbfbfb',
      dieBorder: '#d4d4d4',
      diePip: '#1c1c1c',
      dieText: '#1c1c1c'
    }
  ]
};

customElements.define('player-scoreboard', PlayerScoreboard);