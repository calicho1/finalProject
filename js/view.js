// View module for "My Flashcards". Renders views with template literals, manages the modal, and runs GSAP fade helpers.

const EDIT_ICON =
  '<i class="fa-regular fa-pen-to-square" aria-hidden="true"></i>';
const DELETE_ICON =
  '<i class="fa-regular fa-trash-can" aria-hidden="true"></i>';

// Escapes special HTML characters so user text renders safely inside template strings.
function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

// Escapes special RegExp characters in user search input.
function escapeRegExp(text) {
  return String(text ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Safely highlights all occurrences of query inside text using <mark>.
function highlightMatch(text, query) {
  const raw = String(text ?? '');
  const trimmed = query.trim();
  if (!trimmed) return escapeHtml(raw);

  const regex = new RegExp(`(${escapeRegExp(trimmed)})`, 'gi');
  return raw
    .split(regex)
    .map((part, idx) =>
      idx % 2 === 1
        ? `<mark class="search-highlight">${escapeHtml(part)}</mark>`
        : escapeHtml(part)
    )
    .join('');
}

// Truncates long card text around the first match so search previews stay compact.
function truncateAroundMatch(text, query, maxLength = 90) {
  const raw = String(text ?? '');
  if (raw.length <= maxLength) return raw;

  const lower = raw.toLowerCase();
  const idx = lower.indexOf(query.trim().toLowerCase());
  if (idx === -1 || idx < maxLength - 20) {
    return `${raw.slice(0, maxLength - 1).trimEnd()}…`;
  }

  const start = Math.max(0, idx - 25);
  const end = Math.min(raw.length, start + maxLength);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < raw.length ? '…' : '';
  return `${prefix}${raw.slice(start, end).trim()}${suffix}`;
}

// Renders matching card snippets inside a deck card when a search query is active.
function renderSearchMatches(deck, query) {
  const trimmed = query.trim();
  if (!trimmed) return '';

  const lower = trimmed.toLowerCase();
  const matchingCards = deck.cards.filter(
    (card) =>
      card.question.toLowerCase().includes(lower) ||
      card.answer.toLowerCase().includes(lower)
  );

  if (matchingCards.length === 0) return '';

  const previewItems = matchingCards
    .slice(0, 2)
    .map((card) => {
      const questionMatched = card.question.toLowerCase().includes(lower);
      const label = questionMatched ? 'Q' : 'A';
      const sourceText = questionMatched ? card.question : card.answer;
      const snippet = truncateAroundMatch(sourceText, trimmed);
      return `<li class="deck-search-match-item"><span class="deck-search-match-tag">${label}:</span> ${highlightMatch(snippet, trimmed)}</li>`;
    })
    .join('');

  const remaining = matchingCards.length - 2;
  const moreHtml =
    remaining > 0
      ? `<p class="deck-search-more">+ ${remaining} more matching ${remaining === 1 ? 'card' : 'cards'}</p>`
      : '';

  return `
    <div class="deck-search-matches">
      <p class="deck-search-matches-label">${matchingCards.length} matching ${matchingCards.length === 1 ? 'card' : 'cards'}:</p>
      <ul class="deck-search-match-list">${previewItems}</ul>
      ${moreHtml}
    </div>
  `;
}

// Returns an accessible status pill HTML string for a flashcard's mastery status.
function renderStatusBadge(status) {
  const labels = {
    mastered: 'Mastered',
    review: 'Need Review',
    new: 'New',
  };
  const safeStatus = labels[status] ? status : 'new';
  return `<span class="status-badge status-badge--${safeStatus}">${labels[safeStatus]}</span>`;
}

// Runs a subtle GSAP fade-in animation if GSAP is loaded.
function animateFadeIn(target) {
  if (!target || typeof gsap === 'undefined') return;
  try {
    gsap.fromTo(
      target,
      { opacity: 0, y: 8 },
      {
        opacity: 1,
        y: 0,
        duration: 0.22,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      }
    );
  } catch (err) {
    // Fallback cleanly if GSAP fails
  }
}

// Configures shared modal header, buttons, and error state before opening.
function prepareModal({
  title,
  submitLabel,
  showCancel = true,
  isDanger = false,
}) {
  const modal = document.querySelector('#app-modal');
  const submitBtn = document.querySelector('#modal-submit-btn');
  const cancelBtn = document.querySelector('#modal-cancel-btn');

  document.querySelector('#modal-title').textContent = title;
  submitBtn.textContent = submitLabel;
  submitBtn.classList.toggle('btn-danger', isDanger);
  submitBtn.classList.toggle('btn-primary', !isDanger);
  cancelBtn.classList.toggle('hidden', !showCancel);
  flashcardView.setModalError('');
  return modal;
}

export const flashcardView = {
  // Shows one active view ('home', 'study', 'edit', or 'stats') and hides the others.
  showView(viewName) {
    const views = {
      home: document.querySelector('#view-home'),
      study: document.querySelector('#view-study'),
      edit: document.querySelector('#view-edit'),
      stats: document.querySelector('#view-stats'),
    };

    Object.entries(views).forEach(([name, el]) => {
      if (!el) return;
      if (name === viewName) {
        el.classList.remove('hidden');
        animateFadeIn(el);
      } else {
        el.classList.add('hidden');
      }
    });

    const statsBtn = document.querySelector('#nav-stats-btn');
    if (statsBtn) {
      const isStats = viewName === 'stats';
      statsBtn.classList.toggle('is-active', isStats);
      if (isStats) {
        statsBtn.setAttribute('aria-current', 'page');
      } else {
        statsBtn.removeAttribute('aria-current');
      }
    }
  },

  // Shows or hides the loading indicator.
  showLoading(isLoading) {
    const el = document.querySelector('#loading-message');
    if (!el) return;
    el.classList.toggle('hidden', !isLoading);
  },

  // Shows or hides a load error message at the top of the page.
  showError(message) {
    const el = document.querySelector('#error-message');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('hidden', !message);
  },

  // Renders the deck cards on the Home dashboard.
  renderHome(decks, getMasteryPercent, searchQuery = '') {
    const grid = document.querySelector('#decks-grid');
    const empty = document.querySelector('#home-empty');

    if (decks.length === 0) {
      grid.innerHTML = '';
      grid.classList.add('hidden');
      empty.classList.remove('hidden');
      return;
    }

    grid.classList.remove('hidden');
    empty.classList.add('hidden');

    grid.innerHTML = decks
      .map((deck) => {
        const mastery = getMasteryPercent(deck);
        const count = deck.cards.length;
        const safeTitle = escapeHtml(deck.title);
        const highlightedTitle = highlightMatch(deck.title, searchQuery);
        const searchMatchesHtml = renderSearchMatches(deck, searchQuery);

        return `
          <article class="deck-card">
            <div class="deck-card-header">
              <h2 class="deck-title">${highlightedTitle}</h2>
              <div class="deck-card-actions">
                <button type="button" class="icon-btn" data-action="edit-deck" data-deck-id="${escapeHtml(deck.id)}" title="Edit Deck" aria-label="Edit ${safeTitle}">${EDIT_ICON}</button>
                <button type="button" class="icon-btn icon-btn--delete" data-action="delete-deck" data-deck-id="${escapeHtml(deck.id)}" title="Delete Deck" aria-label="Delete ${safeTitle}">${DELETE_ICON}</button>
              </div>
            </div>
            <div class="deck-meta">
              <span class="deck-count">${count} ${count === 1 ? 'card' : 'cards'}</span>
              <span class="deck-mastery">${mastery}% mastery</span>
            </div>
            <div class="progress-track" role="progressbar" aria-valuenow="${mastery}" aria-valuemin="0" aria-valuemax="100" aria-label="${safeTitle} mastery">
              <div class="progress-fill" style="width: ${mastery}%;"></div>
            </div>
            ${searchMatchesHtml}
            <div class="deck-card-footer">
              <button type="button" class="btn btn-primary" data-action="study-deck" data-deck-id="${escapeHtml(deck.id)}">Study Now</button>
            </div>
          </article>
        `;
      })
      .join('');
  },

  // Renders the Edit Deck view and its card table.
  renderEditDeck(deck) {
    document.querySelector('#edit-deck-title').textContent = deck.title;
    document.querySelector('#edit-cards-heading').textContent =
      `All Cards (${deck.cards.length})`;

    const tbody = document.querySelector('#cards-table-body');
    const empty = document.querySelector('#edit-empty');

    if (deck.cards.length === 0) {
      tbody.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    tbody.innerHTML = deck.cards
      .map(
        (card) => `
          <div class="card-row">
            <div class="card-question">${escapeHtml(card.question)}</div>
            <div class="card-answer">${escapeHtml(card.answer)}</div>
            <div class="card-status">${renderStatusBadge(card.status)}</div>
            <div class="card-actions">
              <button type="button" class="icon-btn" data-action="edit-card" data-card-id="${escapeHtml(card.id)}" title="Edit Card" aria-label="Edit card">${EDIT_ICON}</button>
              <button type="button" class="icon-btn icon-btn--delete" data-action="delete-card" data-card-id="${escapeHtml(card.id)}" title="Delete Card" aria-label="Delete card">${DELETE_ICON}</button>
            </div>
          </div>
        `
      )
      .join('');
  },

  // Renders the active study flashcard in Question or Answer mode.
  renderStudyCard({
    deckTitle,
    card,
    masteredCount,
    totalCards,
    isRevealed,
    animate = true,
  }) {
    const percent =
      totalCards === 0 ? 0 : Math.round((masteredCount / totalCards) * 100);
    document.querySelector('#study-deck-title').textContent = deckTitle;
    document.querySelector('#study-progress').textContent =
      `${masteredCount} of ${totalCards} mastered (${percent}%)`;

    const progressTrack = document.querySelector('#study-progress-track');
    const progressFill = document.querySelector('#study-progress-fill');
    if (progressTrack && progressFill) {
      progressTrack.setAttribute('aria-valuenow', String(percent));
      progressFill.style.width = `${percent}%`;
    }

    document.querySelector('#study-stage').classList.remove('hidden');
    document.querySelector('#study-complete').classList.add('hidden');

    const cardBtn = document.querySelector('#study-card');
    cardBtn.classList.toggle('is-revealed', isRevealed);
    cardBtn.setAttribute('aria-pressed', String(isRevealed));

    document.querySelector('#study-card-label').textContent = isRevealed
      ? 'Answer'
      : 'Question';
    document.querySelector('#study-card-text').textContent = isRevealed
      ? card.answer
      : card.question;
    document.querySelector('#study-reveal-hint').textContent = isRevealed
      ? 'Click to Show Question'
      : 'Click to Reveal Answer';

    if (animate) animateFadeIn(cardBtn);
  },

  // Renders the Study session completion summary.
  renderStudyComplete({ deckTitle, totalCards }) {
    document.querySelector('#study-deck-title').textContent = deckTitle;
    document.querySelector('#study-progress').textContent = 'Session Complete';
    document.querySelector('#study-stage').classList.add('hidden');

    const completeEl = document.querySelector('#study-complete');
    completeEl.classList.remove('hidden');
    animateFadeIn(completeEl);

    document.querySelector('#study-summary-text').textContent =
      `All ${totalCards} ${totalCards === 1 ? 'card' : 'cards'} mastered!`;
  },

  // Renders the Statistics view with overall summary cards and per-deck mastery breakdown.
  renderStats({
    totalDecks,
    totalCards,
    masteredCount,
    reviewCount,
    overallMasteryPercent,
    deckBreakdown,
  }) {
    const summaryGrid = document.querySelector('#stats-summary-grid');
    const deckList = document.querySelector('#stats-deck-list');
    const empty = document.querySelector('#stats-empty');

    const summaryItems = [
      { label: 'Total Decks', value: totalDecks },
      { label: 'Total Cards', value: totalCards },
      { label: 'Mastered', value: masteredCount },
      { label: 'Need Review', value: reviewCount },
      { label: 'Overall Mastery', value: `${overallMasteryPercent}%` },
    ];

    summaryGrid.innerHTML = summaryItems
      .map(
        (item) => `
          <article class="stat-card">
            <span class="stat-value">${escapeHtml(item.value)}</span>
            <span class="stat-label">${escapeHtml(item.label)}</span>
          </article>
        `
      )
      .join('');

    if (deckBreakdown.length === 0) {
      deckList.innerHTML = '';
      empty.classList.remove('hidden');
      return;
    }

    empty.classList.add('hidden');
    deckList.innerHTML = deckBreakdown
      .map((deck) => {
        const safeTitle = escapeHtml(deck.title);
        return `
          <div class="stats-deck-row">
            <div class="stats-deck-info">
              <div class="stats-deck-title-row">
                <span class="stats-deck-title">${safeTitle}</span>
                <span class="stats-deck-percent">${deck.masteryPercent}% mastered</span>
              </div>
              <div class="progress-track" role="progressbar" aria-valuenow="${deck.masteryPercent}" aria-valuemin="0" aria-valuemax="100" aria-label="${safeTitle} mastery">
                <div class="progress-fill" style="width: ${deck.masteryPercent}%;"></div>
              </div>
              <div class="stats-deck-counts">
                <span>${deck.totalCards} ${deck.totalCards === 1 ? 'card' : 'cards'}</span>
                <span>${deck.masteredCount} mastered</span>
                <span>${deck.reviewCount} need review</span>
              </div>
              ${
                deck.cards && deck.cards.length > 0
                  ? `<details class="stats-cards-details">
                      <summary class="stats-cards-summary">Show card mastery status (${deck.masteredCount}/${deck.totalCards} mastered)</summary>
                      <ul class="stats-cards-list">
                        ${deck.cards
                          .map(
                            (card) => `
                              <li class="stats-card-item">
                                <span class="stats-card-question">${escapeHtml(card.question)}</span>
                                ${renderStatusBadge(card.status)}
                              </li>
                            `
                          )
                          .join('')}
                      </ul>
                    </details>`
                  : ''
              }
            </div>
          </div>
        `;
      })
      .join('');
  },

  // Shows or clears an inline validation message inside the modal.
  setModalError(message) {
    const el = document.querySelector('#modal-error');
    if (!el) return;
    el.textContent = message;
    el.classList.toggle('hidden', !message);
  },

  // Opens the modal with a single text input for creating or renaming a deck.
  openDeckModal({ title, submitLabel, initialTitle = '' }) {
    const modal = prepareModal({ title, submitLabel });
    document.querySelector('#modal-fields').innerHTML = `
      <div class="modal-field">
        <label for="modal-deck-title" class="modal-label">Deck Title</label>
        <input id="modal-deck-title" name="deckTitle" class="modal-input" type="text" value="${escapeHtml(initialTitle)}" placeholder="e.g., Interaction Design Principles" required>
      </div>
    `;
    modal.showModal();
    document.querySelector('#modal-deck-title').focus();
  },

  // Opens the modal with Question and Answer textareas for adding or editing a card.
  openCardModal({ title, initialQuestion = '', initialAnswer = '' }) {
    const modal = prepareModal({ title, submitLabel: 'Save Card' });
    document.querySelector('#modal-fields').innerHTML = `
      <div class="modal-field">
        <label for="modal-card-question" class="modal-label">Question/Prompt</label>
        <textarea id="modal-card-question" name="question" class="modal-textarea" rows="4" placeholder="Enter the flashcard question..." required>${escapeHtml(initialQuestion)}</textarea>
      </div>
      <div class="modal-field">
        <label for="modal-card-answer" class="modal-label">Answer</label>
        <textarea id="modal-card-answer" name="answer" class="modal-textarea" rows="4" placeholder="Enter the answer..." required>${escapeHtml(initialAnswer)}</textarea>
      </div>
    `;
    modal.showModal();
    document.querySelector('#modal-card-question').focus();
  },

  // Opens a confirmation dialog (replaces browser confirm()).
  openConfirmModal({
    title,
    message,
    confirmLabel = 'Confirm',
    isDanger = false,
  }) {
    const modal = prepareModal({ title, submitLabel: confirmLabel, isDanger });
    document.querySelector('#modal-fields').innerHTML =
      `<p class="modal-message">${escapeHtml(message)}</p>`;
    modal.showModal();
    document.querySelector('#modal-submit-btn').focus();
  },

  // Opens an informational dialog with a single OK button (replaces browser alert()).
  openInfoModal({ title, message }) {
    const modal = prepareModal({ title, submitLabel: 'OK', showCancel: false });
    document.querySelector('#modal-fields').innerHTML =
      `<p class="modal-message">${escapeHtml(message)}</p>`;
    modal.showModal();
    document.querySelector('#modal-submit-btn').focus();
  },

  // Closes the modal dialog.
  closeModal() {
    const modal = document.querySelector('#app-modal');
    if (modal.open) modal.close();
  },
};
