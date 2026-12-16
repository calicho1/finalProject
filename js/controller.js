// Controller module for "My Flashcards". Wires UI events between flashcardModel and flashcardView.

import { flashcardModel } from './model.js';
import { flashcardView } from './view.js';

const state = {
  searchQuery: '',
  editingDeckId: null,
  study: {
    deckId: null,
    queue: [],
    totalCards: 0,
    masteredCount: 0,
    isRevealed: false,
    isTransitioning: false,
  },
  onModalSubmit: null,
};

// Renders the Home dashboard and switches to the Home view.
function showHome() {
  const decks = flashcardModel.getDecks(state.searchQuery);
  flashcardView.renderHome(
    decks,
    flashcardModel.getMasteryPercent,
    state.searchQuery
  );
  flashcardView.showView('home');
}

// Renders the Edit Deck view for the given deck ID.
function showEditDeck(deckId) {
  const deck = flashcardModel.getDeckById(deckId);
  if (!deck) {
    showHome();
    return;
  }
  state.editingDeckId = deckId;
  flashcardView.renderEditDeck(deck);
  flashcardView.showView('edit');
}

// Renders the Statistics view with overall and per-deck mastery data.
function showStats() {
  const stats = flashcardModel.getOverallStats();
  flashcardView.renderStats(stats);
  flashcardView.showView('stats');
}

// Starts a study session for the given deck ID.
function startStudy(deckId) {
  const deck = flashcardModel.getDeckById(deckId);
  if (!deck || deck.cards.length === 0) {
    flashcardView.openInfoModal({
      title: 'Empty Deck',
      message: 'Add at least one flashcard before studying this deck.',
    });
    state.onModalSubmit = () => true;
    return;
  }

  state.study = {
    deckId: deck.id,
    queue: [...deck.cards],
    totalCards: deck.cards.length,
    masteredCount: 0,
    isRevealed: false,
    isTransitioning: false,
  };

  flashcardView.showView('study');
  renderStudyStep(true);
}

// Renders either the current study card or the session completion summary.
function renderStudyStep(animate = true) {
  const deck = flashcardModel.getDeckById(state.study.deckId);
  const deckTitle = deck ? deck.title : 'Study Deck';

  if (state.study.queue.length === 0) {
    flashcardView.renderStudyComplete({
      deckTitle,
      totalCards: state.study.totalCards,
    });
    return;
  }

  flashcardView.renderStudyCard({
    deckTitle,
    card: state.study.queue[0],
    masteredCount: state.study.masteredCount,
    totalCards: state.study.totalCards,
    isRevealed: state.study.isRevealed,
    animate,
  });
}

// Flashes visual feedback on the triggered rating button before advancing the study card.
function triggerStudyAction(status) {
  if (state.study.isTransitioning) return;
  const btnSelector =
    status === 'review' ? '#need-review-btn' : '#got-right-btn';
  const btn = document.querySelector(btnSelector);

  if (!btn) {
    rateStudyCard(status);
    return;
  }

  state.study.isTransitioning = true;
  btn.classList.add('is-triggered');
  setTimeout(() => {
    btn.classList.remove('is-triggered');
    state.study.isTransitioning = false;
    rateStudyCard(status);
  }, 140);
}

// Records whether the user got the current card right or needs review, looping missed cards to the end.
function rateStudyCard(status) {
  const card = state.study.queue.shift();
  if (!card) return;

  flashcardModel.setCardStatus(state.study.deckId, card.id, status);
  if (status === 'review') {
    state.study.queue.push(card);
  } else if (status === 'mastered') {
    state.study.masteredCount += 1;
  }

  state.study.isRevealed = false;
  renderStudyStep(true);
}

// Wires all DOM event listeners for navigation, search, study, editing, and modals.
function bindEvents() {
  // Navbar
  document.querySelector('#brand-home-btn').addEventListener('click', showHome);
  document.querySelector('#nav-stats-btn').addEventListener('click', showStats);
  document.querySelector('#new-deck-btn').addEventListener('click', () => {
    state.onModalSubmit = (formData) => {
      const title = formData.get('deckTitle').trim();
      if (!title) {
        flashcardView.setModalError('Please enter a deck title.');
        return false;
      }
      flashcardModel.createDeck(title);
      showHome();
      return true;
    };
    flashcardView.openDeckModal({
      title: 'Create New Deck',
      submitLabel: 'Create Deck',
    });
  });

  // Home search & deck card actions
  document.querySelector('#search-input').addEventListener('input', (event) => {
    state.searchQuery = event.target.value;
    const decks = flashcardModel.getDecks(state.searchQuery);
    flashcardView.renderHome(
      decks,
      flashcardModel.getMasteryPercent,
      state.searchQuery
    );
  });

  document.querySelector('#decks-grid').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-action]');
    if (!btn) return;
    const { action, deckId } = btn.dataset;

    if (action === 'study-deck') {
      startStudy(deckId);
    } else if (action === 'edit-deck') {
      showEditDeck(deckId);
    } else if (action === 'delete-deck') {
      const deck = flashcardModel.getDeckById(deckId);
      if (!deck) return;
      state.onModalSubmit = () => {
        flashcardModel.deleteDeck(deckId);
        showHome();
        return true;
      };
      flashcardView.openConfirmModal({
        title: 'Delete Deck',
        message: `Delete "${deck.title}" and all of its cards?`,
        confirmLabel: 'Delete Deck',
        isDanger: true,
      });
    }
  });

  // Edit Deck actions
  document.querySelector('#edit-back-btn').addEventListener('click', showHome);
  document.querySelector('#stats-back-btn').addEventListener('click', showHome);
  document.querySelector('#rename-deck-btn').addEventListener('click', () => {
    const deck = flashcardModel.getDeckById(state.editingDeckId);
    if (!deck) return;
    state.onModalSubmit = (formData) => {
      const newTitle = formData.get('deckTitle').trim();
      if (!newTitle) {
        flashcardView.setModalError('Please enter a deck title.');
        return false;
      }
      flashcardModel.renameDeck(deck.id, newTitle);
      showEditDeck(deck.id);
      return true;
    };
    flashcardView.openDeckModal({
      title: 'Rename Deck',
      submitLabel: 'Save Name',
      initialTitle: deck.title,
    });
  });

  document.querySelector('#add-card-btn').addEventListener('click', () => {
    state.onModalSubmit = (formData) => {
      const question = formData.get('question').trim();
      const answer = formData.get('answer').trim();
      if (!question || !answer) {
        flashcardView.setModalError(
          'Please fill in both the question and answer.'
        );
        return false;
      }
      flashcardModel.addCard(state.editingDeckId, question, answer);
      showEditDeck(state.editingDeckId);
      return true;
    };
    flashcardView.openCardModal({ title: 'Add New Flashcard' });
  });

  document
    .querySelector('#cards-table-body')
    .addEventListener('click', (event) => {
      const btn = event.target.closest('[data-action]');
      if (!btn) return;
      const { action, cardId } = btn.dataset;
      const deck = flashcardModel.getDeckById(state.editingDeckId);
      const card = deck?.cards.find((item) => item.id === cardId);
      if (!card) return;

      if (action === 'edit-card') {
        state.onModalSubmit = (formData) => {
          const question = formData.get('question').trim();
          const answer = formData.get('answer').trim();
          if (!question || !answer) {
            flashcardView.setModalError(
              'Please fill in both the question and answer.'
            );
            return false;
          }
          flashcardModel.updateCard(
            state.editingDeckId,
            cardId,
            question,
            answer
          );
          showEditDeck(state.editingDeckId);
          return true;
        };
        flashcardView.openCardModal({
          title: 'Edit Flashcard',
          initialQuestion: card.question,
          initialAnswer: card.answer,
        });
      } else if (action === 'delete-card') {
        state.onModalSubmit = () => {
          flashcardModel.deleteCard(state.editingDeckId, cardId);
          showEditDeck(state.editingDeckId);
          return true;
        };
        flashcardView.openConfirmModal({
          title: 'Delete Flashcard',
          message: 'Delete this flashcard? This cannot be undone.',
          confirmLabel: 'Delete Card',
          isDanger: true,
        });
      }
    });

  // Study mode actions
  document.querySelector('#study-back-btn').addEventListener('click', showHome);
  document.querySelector('#study-card').addEventListener('click', () => {
    state.study.isRevealed = !state.study.isRevealed;
    renderStudyStep(false);
  });
  document
    .querySelector('#need-review-btn')
    .addEventListener('click', () => rateStudyCard('review'));
  document
    .querySelector('#got-right-btn')
    .addEventListener('click', () => rateStudyCard('mastered'));
  document
    .querySelector('#study-again-btn')
    .addEventListener('click', () => startStudy(state.study.deckId));
  document
    .querySelector('#study-done-home-btn')
    .addEventListener('click', showHome);

  // Study keyboard shortcuts (Space to flip, Left/Right arrows to rate)
  document.addEventListener('keydown', (event) => {
    const studyView = document.querySelector('#view-study');
    const studyStage = document.querySelector('#study-stage');
    const modal = document.querySelector('#app-modal');
    if (
      studyView.classList.contains('hidden') ||
      studyStage.classList.contains('hidden') ||
      modal.open
    ) {
      return;
    }

    if (event.code === 'Space') {
      // Avoid hijacking Space when a rating button is focused so button activation works naturally.
      if (document.activeElement?.closest('#study-actions')) return;
      event.preventDefault();
      state.study.isRevealed = !state.study.isRevealed;
      renderStudyStep(false);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      triggerStudyAction('review');
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      triggerStudyAction('mastered');
    }
  });

  // Footer reset
  document.querySelector('#reset-data-btn').addEventListener('click', () => {
    state.onModalSubmit = async () => {
      try {
        await flashcardModel.resetToStarterData();
        flashcardView.showError('');
        state.searchQuery = '';
        document.querySelector('#search-input').value = '';
        showHome();
      } catch (err) {
        flashcardView.showError(
          'Could not restore starter decks. Please try again.'
        );
      }
      return true;
    };
    flashcardView.openConfirmModal({
      title: 'Reset Starter Decks',
      message:
        'Restore the starter HCI decks? Any custom changes will be overwritten.',
      confirmLabel: 'Reset Decks',
      isDanger: true,
    });
  });

  // Modal events
  const modal = document.querySelector('#app-modal');
  document
    .querySelector('#modal-close-btn')
    .addEventListener('click', flashcardView.closeModal);
  document
    .querySelector('#modal-cancel-btn')
    .addEventListener('click', flashcardView.closeModal);
  modal.addEventListener('click', (event) => {
    if (event.target === modal) flashcardView.closeModal();
  });
  document
    .querySelector('#modal-form')
    .addEventListener('submit', async (event) => {
      event.preventDefault();
      if (state.onModalSubmit) {
        const shouldClose = await state.onModalSubmit(
          new FormData(event.target)
        );
        if (shouldClose === false) return;
      }
      flashcardView.closeModal();
    });
}

// Initializes the app once the DOM is ready.
async function initApp() {
  bindEvents();
  flashcardView.showLoading(true);
  try {
    await flashcardModel.init();
    flashcardView.showError('');
  } catch (err) {
    flashcardView.showError(
      'Could not load starter decks. Make sure you are running via an HTTP server.'
    );
  } finally {
    flashcardView.showLoading(false);
  }
  showHome();
}

document.addEventListener('DOMContentLoaded', initApp);
