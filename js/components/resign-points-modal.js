// js/components/resign-points-modal.js - Modal to choose resignation Cube multiplier

import {
  attachModalDismissListeners,
  attachModalKeyController,
  focusInitialElement,
  isButtonLikeElement,
} from "./shared-modal-interactions.js";

class ResignPointsModal extends HTMLElement {
  constructor() {
    super();    
    /** @type {string} */ this.player = 'black';
    /** @type {string} */ this.playerName = '';
    /** @type {number} */ this.cubeValue = 1;
    /** @type {string} */ this.theme = 'floating';
    /** @type {string} */ this.mode = 'single';
    /** @type {number} */ this.ante = 10;
    /** @type {number} */ this.matchTarget = 3;
    /** @type {number} */ this.currentScore = 0;
    this._detachKeyController = null;
    this._detachDismissListeners = null;
  }

  connectedCallback() {
    this.player = this.getAttribute('player') || 'black';
    this.playerName = this.getAttribute('player-name') || '';
    this.cubeValue = Number(this.getAttribute('cube-value') || '1') || 1;
    this.theme = this.getAttribute('theme') || 'floating';
    this.mode = this.getAttribute('mode') || 'single';
    this.ante = Number(this.getAttribute('ante') || '10') || 10;
    this.matchTarget = Number(this.getAttribute('match-target') || '3') || 3;
    this.currentScore = Number(this.getAttribute('winner-score') || '0') || 0;
    
    this.render();
    this.initListeners();
    this._attachSharedControllers();

    focusInitialElement(this, ['#resign-modal-cancel'], {
      useRaf: true,
      preventScroll: true,
      isActive: () => this.isConnected,
    });
  }

  disconnectedCallback() {
    this._detachKeyController?.();
    this._detachKeyController = null;
    this._detachDismissListeners?.();
    this._detachDismissListeners = null;
  }

  _attachSharedControllers() {
    this._detachKeyController?.();
    this._detachKeyController = attachModalKeyController({
      host: this,
      trapScope: () => this.querySelector('.modal-card'),
      onEscape: () => this._cancelResign(),
      onKeyDown: (ke) => {
        const currentButtons = /** @type {HTMLButtonElement[]} */ (
          Array.from(this.querySelectorAll('.resign-option-btn'))
        );

        if ((ke.key === 'ArrowDown' || ke.key === 'ArrowUp') 
          && currentButtons.length > 0) {
          ke.preventDefault();
          const currentIndex = Math.max(
            0,
            currentButtons.findIndex(
              (b) => b.classList.contains('selected') || b === document.activeElement,
            ),
          );
          const delta = ke.key === 'ArrowDown' ? 1 : -1;
          const nextIndex =
            (currentIndex + delta + currentButtons.length) % currentButtons.length;
          const nextBtn = currentButtons[nextIndex];
          currentButtons.forEach((b) => b.classList.remove('selected'));
          nextBtn.classList.add('selected');
          nextBtn.focus();
          return true;
        }

        if (ke.key === 'ArrowLeft' || ke.key === 'ArrowRight') {
          const cancelBtn = /** @type {HTMLButtonElement | null} */
            (this.querySelector('#resign-modal-cancel'));
          const confirmBtn = /** @type {HTMLButtonElement | null} */
            (this.querySelector('#resign-modal-confirm'));
          const actionButtons = /** @type {HTMLButtonElement[]} */
            ([cancelBtn, confirmBtn].filter(Boolean));
          if (actionButtons.length > 0) {
            ke.preventDefault();
            const currentIdx = actionButtons.findIndex(
              (btn) => btn === document.activeElement
            );
            const delta = ke.key === 'ArrowRight' ? 1 : -1;
            const nextIdx = currentIdx === -1
              ? (ke.key === 'ArrowRight' ? 1 % actionButtons.length : 0)
              : (currentIdx + delta + actionButtons.length) % actionButtons.length;
            actionButtons[nextIdx]?.focus();
            return true;
          }
        }

        const isSpace = ke.key === ' ' || ke.code === 'Space';
        if (ke.key === 'Enter' || isSpace) {
          const activeEl = document.activeElement;
          if (isButtonLikeElement(activeEl) && this.contains(activeEl)) {
            return false;
          }
          ke.preventDefault();
          const activeConfirmBtn = /** @type {HTMLButtonElement | null} */ (
            this.querySelector('#resign-modal-confirm')
          );
          activeConfirmBtn?.click();
          return true;
        }

        return false;
      },
    });

    this._detachDismissListeners?.();
    this._detachDismissListeners = attachModalDismissListeners({
      host: this,
      onDismiss: () => this._cancelResign(),
      dismissSelectors: ['.modal-backdrop', '#resign-modal-cancel'],
    });
  }

  static get observedAttributes() {
    return [
      'player',
      'player-name',
      'cube-value',
      'theme',
      'mode',
      'ante',
      'match-target',
      'winner-score'
    ];
  }

  /**
   * @param {string} name
   * @param {string | null} oldValue
   * @param {string | null} newValue
   */
  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || newValue === null) return;
    if (name === 'player') this.player = newValue;
    if (name === 'player-name') this.playerName = newValue;
    if (name === 'cube-value') this.cubeValue = Number(newValue) || 1;
    if (name === 'theme') this.theme = newValue;
    if (name === 'mode') this.mode = newValue;
    if (name === 'ante') this.ante = Number(newValue) || 10;
    if (name === 'match-target') this.matchTarget = Number(newValue) || 3;
    if (name === 'winner-score') this.currentScore = Number(newValue) || 0;

    if (this.isConnected) {
      this.render();
      this.initListeners();
    }
  }

  _cancelResign() {
    this.dispatchEvent(new CustomEvent('resign-cancelled', {
      detail: { player: this.player },
      bubbles: true,
      composed: true,
    }));
    this.remove();
  }

  /**
   * @param {number} points
   * @returns {string}
   */
  formatBadge(points) {
    const ptLabel = `${points} pt${points === 1 ? '' : 's'}`;

    if (this.mode === 'money') {
      return `${ptLabel} · $${points * this.ante}`;
    }
    if (this.mode === 'match') {
      const winsMatch = (this.currentScore + points) >= this.matchTarget;
      return winsMatch ? `${ptLabel} · Match` : ptLabel;
    }
    return ptLabel;
  }

  render() {
    const normalPts = this.cubeValue;
    const gammonPts = this.cubeValue * 2;
    const backgammonPts = this.cubeValue * 3;
    const fallBackName = this.player === 'black' ? 'Player 1' 
      : this.player === 'white' ? 'Player 2'
      : (this.player || 'Player 1');
    const displayName = this.playerName?.trim() || fallBackName;

    const options = [
      {
        type: 'single',
        label: 'Normal',
        multiplierText: `1x Cube (${this.cubeValue})`,
        points: normalPts
      },
      {
        type: 'gammon',
        label: 'Gammon',
        multiplierText: `2x Cube (${this.cubeValue})`,
        points: gammonPts
      },
      {
        type: 'backgammon',
        label: 'Backgammon',
        multiplierText: `3x Cube (${this.cubeValue})`,
        points: backgammonPts
      }
    ];

    this.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card ${this.theme}" role="dialog"
          aria-modal="true" aria-labelledby="resign-modal-title">
          <h2 id="resign-modal-title">Resign Game</h2>
          <p class="modal-helper">
            ${displayName}, how many points are you willing to concede?
            (Cube value: <strong>${this.cubeValue}</strong>)
          </p>

          <div class="resign-options" role="group" 
            aria-label="Resignation point options">
            ${options.map((opt, idx) => `
                <button
                  type="button"
                  class="resign-option-btn ${idx === 0 ? 'selected' : ''}"
                  data-resign-type="${opt.type}"
                  data-points="${opt.points}"
                >
                  <span class="resign-opt-main">
                    <span class="resign-opt-title">${opt.label}</span>
                    <span class="resign-opt-sub">${opt.multiplierText}</span>
                  </span>
                  <span class="resign-opt-badge">
                    ${this.formatBadge(opt.points)}
                  </span>
                </button>
              `).join('')}
          </div>

          <div class="modal-actions">
              <button type="button" id="resign-modal-cancel" class="modal-btn secondary">
                Cancel
              </button>
              <button type="button" id="resign-modal-confirm" class="modal-btn primary">
                Resign
              </button>
          </div>
        </div>
      </div>

      <style>${this._styles()}</style>
    `;
  }

  initListeners() {
    const optionButtons = Array.from(
      /** @type {NodeListOf<HTMLButtonElement>} */ (
        this.querySelectorAll('.resign-option-btn')
      ),
    );
    const confirmBtn = /** @type {HTMLButtonElement | null} */ (
      this.querySelector('#resign-modal-confirm')
    );
    const cancelBtn = /** @type {HTMLButtonElement | null} */ (
      this.querySelector('#resign-modal-cancel')
    );

    const selectOption = (/** @type {HTMLButtonElement} */ btn) => {
      optionButtons.forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');      
    };

    optionButtons.forEach((btn) => {
      btn.addEventListener('click', () => selectOption(btn));
    });

    confirmBtn?.addEventListener('click', () => {
      const selectedBtn = /** @type {HTMLButtonElement | null} */ (
        this.querySelector('.resign-option-btn.selected')
      );
      const points = Number(selectedBtn?.dataset.points || this.cubeValue);
      const resignType = selectedBtn?.dataset.resignType || 'single';

      this.dispatchEvent(new CustomEvent('resign-confirmed', {
        detail: {
          player: this.player,
          points,
          resignType
        },
        bubbles: true,
        composed: true
      }));
      this.remove();
    });

    cancelBtn?.addEventListener('click', () => {
      this._cancelResign();
    });    
  }

  _styles() {
    return `
      resign-points-modal .resign-options {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 18px;
      }

      resign-points-modal .resign-option-btn {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        background: rgba(255, 255, 255, 0.05);
        color: inherit;
        font-family: inherit;
        cursor: pointer;
        text-align: left;
        transition: border-color 0.15s, background 0.15s, transform 0.1s;
      }

      resign-points-modal .resign-option-btn:hover {
        background: rgba(255, 255, 255, 0.1);
        border-color: rgba(255, 255, 255, 0.32);
      }

      resign-points-modal .resign-option-btn.selected {
        border-color: rgba(96, 165, 250, 0.85);
        background: rgba(96, 165, 250, 0.18);
      }

      resign-points-modal .modal-card.card .resign-option-btn {
        background: rgba(18, 11, 7, 0.36);
        border-color: rgba(235, 190, 125, 0.2);
      }

      resign-points-modal .modal-card.card .resign-option-btn:hover {
        background: rgba(212, 163, 115, 0.14);
        border-color: rgba(235, 190, 125, 0.42);
      }

      resign-points-modal .modal-card.card .resign-option-btn.selected {
        border-color: #d4a373;
        background: rgba(212, 163, 115, 0.24);
      }

      resign-points-modal .resign-opt-main {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }

      resign-points-modal .resign-opt-title {
        font-size: 0.95rem;
        font-weight: 600;
      }

      resign-points-modal .resign-opt-sub {
        font-size: 0.78rem;
        opacity: 0.8;
      }

      resign-points-modal .resign-opt-badge {
        font-size: 0.82rem;
        font-weight: 600;
        padding: 4px 8px;
        border-radius: 6px;
        background: rgba(0, 0, 0, 0.3);
      }

      resign-points-modal #resign-modal-cancel:focus,
      resign-points-modal #resign-modal-cancel:focus-visible {
        outline: 2px solid #60a5fa;
        outline-offset: 2px;
        box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.25);
      }

      resign-points-modal .modal-card.card #resign-modal-cancel:focus,
      resign-points-modal .modal-card.card #resign-modal-cancel:focus-visible {
        outline-color: #d4a373;
        box-shadow: 0 0 0 3px rgba(212, 163, 115, 0.28);
      }
    `;
  }  
}

customElements.define('resign-points-modal', ResignPointsModal);