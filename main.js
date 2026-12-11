import { fetchUsers, fetchUser } from './api.js';
import {
  parseUserNames,
  normaliseUser,
  getAllLanguages,
  getRankingRows,
  buildResultsMessage,
} from './logic.js';
import { populateDropDown, populateTable } from './ui.js';

export { fetchUser, fetchUsers };

export function init(root = document, fetchFn = undefined) {
  const el = {
    form: root.querySelector('form'),
    input: root.getElementById('user-input'),
    dropdown: root.getElementById('results-dropdown'),
    message: root.getElementById('results-message'),
    error: root.getElementById('input-error'),
    tableBody: root.querySelector('.leader-board tbody'),
  };

  let validUsers = [];

  const clearFeedback = () => {
    el.message.textContent = '';
    el.error.textContent = '';
  };

  const showRankings = () =>
    populateTable(el.tableBody, getRankingRows(validUsers, el.dropdown.value));

  async function handleSubmit(e) {
    e.preventDefault();
    clearFeedback();

    const userNames = parseUserNames(el.input.value);
    if (userNames.length === 0) {
      el.tableBody.replaceChildren();
      el.error.textContent =
        'No input entered.  Please add usernames before submitting.';
      return;
    }
    el.input.value = '';

    const details = await fetchUsers(userNames, fetchFn || fetch);
    validUsers = details.fetchedUsers
      .map(normaliseUser)
      .sort((a, b) => b.overallScore - a.overallScore);

    populateDropDown(el.dropdown, getAllLanguages(validUsers));
    showRankings();
    el.message.textContent = buildResultsMessage(validUsers.length, details);
  }

  el.form.addEventListener('submit', handleSubmit);
  el.dropdown.addEventListener('change', showRankings);
  el.input.addEventListener('input', () => {
    clearFeedback();
    el.tableBody.replaceChildren();
  });

  return { handleSubmit };
}

if (typeof document !== 'undefined' && document.readyState !== 'loading') {
  init();
}
