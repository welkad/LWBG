// js/components/dice-legend.js: Render dynamic action buttons supporting Normal and Icon views

class DiceLegend extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <div class="dice-legend">
        <!-- ROLL -->
        <button id="action-roll-btn" class="legend-btn hidden" title="Roll Dice (R)" disabled="">
          <span class="icon-content">🎲</span>
          <span class="key-badge">R</span>
          <span class="btn-label">: Roll</span>
        </button>

        <!-- UNDO -->
        <button id="action-undo-btn" class="legend-btn hidden" title="Undo Move (U)" disabled="">
          <span class="icon-content">↩️</span>
          <span class="key-badge">U</span>
          <span class="btn-label">: Undo</span>
        </button>

        <!-- DONE -->
        <button id="action-done-btn" class="legend-btn hidden" title="Finish Turn (D)" disabled="">
          <span class="icon-content">✅</span>
          <span class="key-badge">D</span>
          <span class="btn-label">: Done</span>
        </button>

        <!-- RESIGN -->
        <button id="action-resign-btn" class="legend-btn hidden" title="Resign Game (Q)">
          <span class="icon-content">❌</span>
          <span class="key-badge">Q</span>
          <span class="btn-label">: Resign</span>
        </button>

        <!-- CONFIRM -->
        <button id="action-yes-btn" class="legend-btn" title="Confirm (Y)">
          <span class="icon-content">👍</span>
          <span class="key-badge">Y</span>      
          <span id="label-yes" class="btn-label">: Play Again</span>
        </button>

        <!-- CANCEL -->
        <button id="action-no-btn" class="legend-btn" title="Cancel (N)">
          <span class="icon-content">👎</span>
          <span class="key-badge">N</span>
          <span id="label-no" class="btn-label">: Decline</span>
        </button>
      </div>

      <style>
        /* ==========================================
            CONTAINER STYLING
            ========================================== */
        .dice-legend {
          display: flex;
          justify-content: center;
          align-items: center;
          gap: 16px; /* Increased gap from 8px so buttons have breathing room */
          margin: 16px 0;          
          width: 100%;
        }

        /* ==========================================
            KEY BADGE & LABEL STYLING
            ========================================== */
        .key-badge {
          background: rgba(255, 255, 255, 0.15);
          color: #fbfbfb;
          border: 1px solid rgba(255, 255, 255, 0.25);
          border-radius: 4px;
          font-family: monospace;
          font-size: 0.85rem;
          display: inline-flex;
          justify-content: center;
          align-items: center;
          width: 22px;
          height: 22px;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
        }

        .btn-label {
          font-weight: 400;
          color: #fff;
        }
        
        /* ==========================================
            DEFAULT BUTTON STYLING (Normal View)
            ========================================== */
        .legend-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: transparent;
          border: none;
          color: #d4d4d4;
          padding: 4px 10px;
          border-radius: 6px;
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          transition: 
            background-color 0.15s ease-in-out,
            border-color 0.15s ease-in-out,
            color 0.15s ease-in-out,
            transform 0.15s ease-in-out,
            opacity 0.15s ease-in-out;
          user-select: none;
        }

        /* Button hover capsule effect for normal view */
        .legend-btn:hover:not(:disabled) {
          background: #3a3a3a;
          border-color: rgba(255, 255, 255, 0.4);
          color: #fff;
          transform: translateY(-1px);
        }
        
        /* Button active/click reset */
        .legend-btn:active:not(:disabled) {
          transform: translateY(1px);
        }

        .legend-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
          pointer-events: auto;
          box-shadow: none;
        }

        /* Utility class to completely hide buttons */
        .legend-btn.hidden {
          display: none !important;
        }

        /* Hide emoji icons by default in Normal View */
        .icon-content {
          display: none;
        }

        /* ============================================
            ICON VIEW STYLING (Triggered via .icon-view)
            ============================================ */
        /* Adjust spacing gap between buttons in icon view */
        :host(.icon-view) .dice-legend,
        .dice-legend.icon-view {
          gap: 18px;  
          margin: 16px 0;
        }

        /* Collapse button width down to 48px and remove background fill */
        :host(.icon-view) .legend-btn,
        .dice-legend.icon-view .legend-btn {
          flex: 0 0 48px;
          width: 48px;
          min-width: 48px;
          background: none !important;
          padding: 0;
        }

        /* Prevent background container ghost boxes on hover in icon view */
        :host(.icon-view) .legend-btn:hover:not(:disabled),
        .dice-legend.icon-view .legend-btn:hover:not(:disabled) {
          background: none !important;
        }

        /* Hide text labels and keyboard letter badges in icon view */
        :host(.icon-view) .key-badge,
        :host(.icon-view) .btn-label,
        .dice-legend.icon-view .key-badge,
        .dice-legend.icon-view .btn-label {
          display: none !important;
        }

        /* Render and style the emoji icons as square boxes */
        :host(.icon-view) .icon-content,
        .dice-legend.icon-view .icon-content {
          display: flex;
          align-items: center;
          justify-content: center;
          width: 48px;
          height: 48px;
          font-size: 22px;
          border-radius: 12px;
          border: 2px solid rgba(255, 255, 255, 0.2);          
          transition: 
            background-color 0.15s ease-in-out,
            border-color 0.15s ease-in-out,
            color 0.15s ease-in-out,
            transform 0.15s ease-in-out,
            opacity 0.15s ease-in-out;
        }

        /* Default icon hover state (White border highlight + background tint) */
        :host(.icon-view) .legend-btn:hover:not(:disabled) .icon-content,
        .dice-legend.icon-view .legend-btn:hover:not(:disabled) .icon-content {
          border-color: rgba(255, 255, 255, 0.4);
          background: rgba(255, 255, 255, 0.15);
        }

        /* =============================================
            ACCENT BUTTON COLORS (Done / Resign / Cancel)
            ============================================= */
        /* Done button border and hover states (Green accent) */
        :host(.icon-view) #action-done-btn .icon-content,
        .dice-legend.icon-view #action-done-btn .icon-content {
          border-color: rgba(46, 204, 113, 0.4);
        }
        :host(.icon-view) #action-done-btn:hover:not(:disabled) .icon-content,
        .dice-legend.icon-view #action-done-btn:hover:not(:disabled) .icon-content {
          background: rgba(46, 204, 113, 0.2);
          border-color: #2ecc71;
        }

        /* Resign & Cancel button border states (Red accent) */
        :host(.icon-view) #action-resign-btn .icon-content, :host(.icon-view) #action-no-btn .icon-content,
        .dice-legend.icon-view #action-resign-btn .icon-content, .dice-legend.icon-view #action-no-btn .icon-content {
          border-color: rgba(231, 76, 60, 0.4);          
        }
        /* Resign & Cancel button hover states (Red accent) */
        :host(.icon-view) #action-resign-btn:hover:not(:disabled) .icon-content, :host(.icon-view) #action-no-btn:hover:not(:disabled) .icon-content,
        .dice-legend.icon-view #action-resign-btn:hover:not(:disabled) .icon-content, .dice-legend.icon-view #action-no-btn:hover:not(:disabled) .icon-content {
          background: rgba(231, 76, 60, 0.2);
          border-color: #e74c3c;
        }

        /* Locked state styling - force not-allowed cursor on all buttons */
        :host(.input-locked) .legend-btn,
        .dice-legend.input-locked .legend-btn,
        :host(.input-locked) .legend-btn:hover,
        .dice-legend.input-locked .legend-btn:hover {
          cursor: not-allowed !important;
          pointer-events: none;
          opacity: 0.6;
        }
      </style>      
    `;
  }
}

customElements.define('dice-legend', DiceLegend);