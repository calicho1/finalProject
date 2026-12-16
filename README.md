# My Flashcards (`finalProject`)

A flashcard creation, organization, and active-recall study web app built with **HTML**, **CSS**, and **JavaScript** (MVC architecture) for **INST 630**.

**Live Site:** https://calicho1.github.io/finalProject/

## Features
- **Deck Dashboard & Search:** View starter HCI decks, track mastery progress, and search across deck titles and card content.
- **Study Mode:** Flip cards to reveal answers (`Space` or click), mark cards **Need Review** (`ArrowLeft`) to loop them to the end of the session until mastered, or **Got it Right** (`ArrowRight`).
- **Deck Editor & Modals:** Create, rename, and delete decks or flashcards with in-app confirmation modals; changes persist in `localStorage`.
- **Statistics:** View overall and per-deck mastery breakdowns.

## Running Locally
1. Open the project folder in VS Code.
2. Start **Live Server** on `index.html` (or run any local HTTP server, since ES modules and `fetch` require HTTP).

## Credits & Libraries
- [GSAP](https://gsap.com/) for subtle view and card transitions
- [Font Awesome](https://fontawesome.com/) for UI icons
