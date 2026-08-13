const STORAGE_KEY = 'flowboard-tickets-v1';
const statuses = ['stuck', 'todo', 'doing', 'done'];
const seedTickets = [
  { id: crypto.randomUUID(), title: 'Sketch the first bright idea', status: 'todo', notes: 'Give the thought a little room before making it perfect.', due: '' },
  { id: crypto.randomUUID(), title: 'Ask for a second pair of eyes', status: 'doing', notes: 'A fresh perspective might be exactly what this needs.', due: '' },
  { id: crypto.randomUUID(), title: 'Waiting on the good news', status: 'stuck', notes: 'The next step is with someone else for now.', due: '' },
  { id: crypto.randomUUID(), title: 'Send the tiny thank-you', status: 'done', notes: '', due: '' }
];
let tickets = loadTickets();
let expandedId = null;
let draggedId = null;
let dropPlaceholder = null;
let dropPlaceholderHeight = 48;

function loadTickets() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || seedTickets; } catch { return seedTickets; }
}
function saveTickets() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
}
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, character => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#039;', '"':'&quot;' })[character]); }
function parseDateOnly(value) { const [year, month, day] = value.split('-').map(Number); return new Date(year, month - 1, day); }
function dueClass(due) {
  if (!due) return '';
  const date = parseDateOnly(due); const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const difference = Math.round((date - day) / 86400000);
  return difference === 0 ? 'today' : difference === 1 ? 'tomorrow' : '';
}
function dueText(due) { if (!due) return ''; return `Due ${parseDateOnly(due).toLocaleDateString(undefined, { month:'short', day:'numeric' })}`; }
function render() {
  statuses.forEach(status => {
    const list = document.querySelector(`[data-list="${status}"]`);
    list.innerHTML = tickets.filter(ticket => ticket.status === status).map(renderTicket).join('');
    document.querySelector(`[data-count="${status}"]`).textContent = tickets.filter(ticket => ticket.status === status).length;
  });
  bindTicketEvents();
}
function renderTicket(ticket) {
  const expanded = expandedId === ticket.id;
  const nextStatus = statuses[statuses.indexOf(ticket.status) + 1];
  const deadlineClass = dueClass(ticket.due);
  return `<article class="ticket ${expanded ? 'expanded' : ''}" draggable="${!expanded}" tabindex="0" data-ticket-id="${ticket.id}">
    <div class="ticket-row"><p class="ticket-title">${escapeHtml(ticket.title)}</p><button class="advance-ticket" type="button" ${nextStatus ? `data-next-status="${nextStatus}" aria-label="Move to ${nextStatus}" title="Move to ${nextStatus}"` : 'disabled aria-label="Already in done" title="Already in done"'}>→</button></div>
    ${ticket.notes?.trim() ? '<span class="notes-badge">Notes</span>' : ''}
    ${ticket.due ? `<div class="deadline-badge ${deadlineClass}">${dueText(ticket.due)}</div>` : ''}
    <div class="ticket-details">
      <label>Notes<textarea data-field="notes" rows="5" maxlength="1000" placeholder="A little more context...">${escapeHtml(ticket.notes || '')}</textarea></label>
      <label class="due-label ${deadlineClass}">Deadline<input type="date" data-field="due" value="${ticket.due || ''}"></label>
      <button class="delete-ticket" type="button">Delete ticket</button>
    </div>
  </article>`;
}
function placeTicket(ticketId, status, beforeId = null) {
  const ticketIndex = tickets.findIndex(ticket => ticket.id === ticketId);
  if (ticketIndex < 0) return;
  const [ticket] = tickets.splice(ticketIndex, 1);
  ticket.status = status;
  const targetIndex = beforeId ? tickets.findIndex(item => item.id === beforeId) : -1;
  if (targetIndex < 0) tickets.push(ticket);
  else tickets.splice(targetIndex, 0, ticket);
}
function clearDropPlaceholder() {
  dropPlaceholder?.remove();
  dropPlaceholder = null;
  dropPlaceholderHeight = 48;
}
function updateDropPlaceholder(list, pointerY) {
  if (!dropPlaceholder) {
    dropPlaceholder = document.createElement('div');
    dropPlaceholder.className = 'drop-placeholder';
    dropPlaceholder.setAttribute('aria-hidden', 'true');
  }
  dropPlaceholder.style.flexBasis = `${dropPlaceholderHeight}px`;
  const cards = [...list.querySelectorAll('.ticket:not(.dragging)')];
  const target = cards.find(card => pointerY < card.getBoundingClientRect().top + card.getBoundingClientRect().height / 2);
  dropPlaceholder.dataset.beforeId = target?.dataset.ticketId || '';
  if (target) list.insertBefore(dropPlaceholder, target);
  else list.append(dropPlaceholder);
}
function bindTicketEvents() {
  document.querySelectorAll('.ticket').forEach(card => {
    card.addEventListener('click', event => {
      if (event.target.closest('.ticket-details')) return;
      expandedId = expandedId === card.dataset.ticketId ? null : card.dataset.ticketId;
      render();
      document.querySelector(`[data-ticket-id="${card.dataset.ticketId}"]`)?.focus();
    });
    card.addEventListener('dragstart', () => {
      draggedId = card.dataset.ticketId;
      clearDropPlaceholder();
      dropPlaceholderHeight = card.offsetHeight;
      card.classList.add('dragging');
      const list = card.closest('.ticket-list');
      dropPlaceholder = document.createElement('div');
      dropPlaceholder.className = 'drop-placeholder';
      dropPlaceholder.setAttribute('aria-hidden', 'true');
      const nextCard = card.nextElementSibling;
      dropPlaceholder.dataset.beforeId = nextCard?.dataset.ticketId || '';
      if (nextCard) list.insertBefore(dropPlaceholder, nextCard);
      else list.append(dropPlaceholder);
      dropPlaceholder.style.flexBasis = `${dropPlaceholderHeight}px`;
    });
    card.addEventListener('dragend', () => { draggedId = null; clearDropPlaceholder(); card.classList.remove('dragging'); document.querySelectorAll('.column, .ticket').forEach(element => element.classList.remove('is-over', 'is-drop-target')); });
    card.querySelector('.advance-ticket')?.addEventListener('click', event => { event.stopPropagation(); const ticket = findTicket(card.dataset.ticketId); ticket.status = event.currentTarget.dataset.nextStatus; expandedId = null; saveTickets(); render(); });
    card.querySelectorAll('[data-field]').forEach(field => field.addEventListener('change', () => updateTicket(card.dataset.ticketId, field.dataset.field, field.value)));
    card.querySelector('.delete-ticket')?.addEventListener('click', () => { tickets = tickets.filter(ticket => ticket.id !== card.dataset.ticketId); expandedId = null; saveTickets(); render(); });
  });
}
function findTicket(id) { return tickets.find(ticket => ticket.id === id); }
function updateTicket(id, field, value) { const ticket = findTicket(id); ticket[field] = value; saveTickets(); render(); expandedId = id; }

document.querySelectorAll('.column').forEach(column => {
  column.addEventListener('dragover', event => { event.preventDefault(); column.classList.add('is-over'); });
  column.addEventListener('dragleave', event => { if (!column.contains(event.relatedTarget)) column.classList.remove('is-over'); });
  column.addEventListener('drop', event => { event.preventDefault(); clearDropPlaceholder(); if (!draggedId) return; placeTicket(draggedId, column.dataset.status); expandedId = null; saveTickets(); render(); });
  const list = column.querySelector('.ticket-list');
  list.addEventListener('dragover', event => { event.preventDefault(); event.stopPropagation(); column.classList.add('is-over'); updateDropPlaceholder(list, event.clientY); });
  list.addEventListener('dragleave', event => { if (!list.contains(event.relatedTarget)) { clearDropPlaceholder(); column.classList.remove('is-over'); } });
  list.addEventListener('drop', event => { event.preventDefault(); event.stopPropagation(); if (!draggedId) return; const beforeId = dropPlaceholder?.dataset.beforeId || null; clearDropPlaceholder(); placeTicket(draggedId, column.dataset.status, beforeId); expandedId = null; saveTickets(); render(); });
});
function focusColumn(columnIndex) {
  const columns = [...document.querySelectorAll('.column')];
  columns[Math.max(0, Math.min(columnIndex, columns.length - 1))]?.focus();
}
function focusTicket(column, ticketIndex) {
  const ticketsInColumn = [...column.querySelectorAll('.ticket')];
  ticketsInColumn[Math.max(0, Math.min(ticketIndex, ticketsInColumn.length - 1))]?.focus();
}
function focusNearestTicket(columnIndex, direction) {
  const columns = [...document.querySelectorAll('.column')];
  for (let index = columnIndex + direction; index >= 0 && index < columns.length; index += direction) {
    const ticketsInColumn = columns[index].querySelectorAll('.ticket');
    if (ticketsInColumn.length) {
      ticketsInColumn[direction > 0 ? 0 : ticketsInColumn.length - 1].focus();
      return;
    }
  }
}
document.addEventListener('keydown', event => {
  const activeElement = document.activeElement;
  const isTyping = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(activeElement?.tagName);
  if (isTyping) return;
  const column = activeElement?.closest?.('.column');
  const ticket = activeElement?.closest?.('.ticket');
  if (!column || (!ticket && activeElement !== column)) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      focusColumn(event.key === 'ArrowRight' ? 0 : document.querySelectorAll('.column').length - 1);
    }
    return;
  }
  const columns = [...document.querySelectorAll('.column')];
  const columnIndex = columns.indexOf(column);
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    const direction = event.key === 'ArrowRight' ? 1 : -1;
    if (ticket?.classList.contains('expanded')) {
      const nextStatus = statuses[statuses.indexOf(ticket.closest('.column').dataset.status) + direction];
      if (!nextStatus) return;
      const ticketData = findTicket(ticket.dataset.ticketId);
      ticketData.status = nextStatus;
      saveTickets();
      render();
      document.querySelector(`[data-ticket-id="${ticketData.id}"]`)?.focus();
    } else {
      focusColumn(columnIndex + direction);
    }
  } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault();
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    if (ticket) {
      const ticketIndex = [...column.querySelectorAll('.ticket')].indexOf(ticket);
      const nextIndex = ticketIndex + direction;
      if (nextIndex >= 0 && nextIndex < column.querySelectorAll('.ticket').length) focusTicket(column, nextIndex);
      else focusNearestTicket(columnIndex, direction);
    } else if (column.querySelectorAll('.ticket').length) {
      focusTicket(column, direction > 0 ? 0 : column.querySelectorAll('.ticket').length - 1);
    } else {
      focusNearestTicket(columnIndex, direction);
    }
  } else if (event.key === 'Enter' && ticket) {
    event.preventDefault();
    const ticketId = ticket.dataset.ticketId;
    expandedId = expandedId === ticketId ? null : ticketId;
    render();
    document.querySelector(`[data-ticket-id="${ticketId}"]`)?.focus();
  }
});
const composer = document.querySelector('#todo-composer');
const composerInput = document.querySelector('#new-ticket-title');
composer.addEventListener('submit', event => { event.preventDefault(); const title = composerInput.value.trim(); if (!title) return; tickets.unshift({ id: crypto.randomUUID(), title, status: 'todo', notes: '', due: '' }); saveTickets(); composer.reset(); render(); composerInput.focus(); });
document.addEventListener('keydown', event => { const activeElement = document.activeElement; const isTyping = ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(activeElement?.tagName); if (event.key === ' ' && !isTyping) { event.preventDefault(); composerInput.focus(); } });
render();
document.querySelector('[data-status="todo"]')?.focus();
