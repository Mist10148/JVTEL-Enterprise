import { apiGet, apiPut, requireUser, can } from '../api.js';
import { formatDateTime, statusLabel } from './format.js';
import { showMessage, showStatus, createButton } from './ui-helpers.js';

const user = await requireUser();
const canEdit = can('website', 'edit');

const inquiryStatus = document.querySelector('#inquiry-status');
const inquiryList = document.querySelector('#inquiry-list');
const inquiryMessage = document.querySelector('#inquiry-message');
const reviewList = document.querySelector('#review-list');
const reviewMessage = document.querySelector('#review-message');

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

function contactLinks(inquiry) {
  const wrap = el('p', 'admin-actions');
  if (inquiry.email) {
    const mail = el('a', '', inquiry.email);
    mail.href = 'mailto:' + inquiry.email + '?subject=' + encodeURIComponent('Re: your message to JVTEL Enterprise');
    wrap.append(mail);
  }
  if (inquiry.phone) {
    const call = el('a', '', inquiry.phone);
    call.href = 'tel:' + inquiry.phone.replace(/[^0-9+]/g, '');
    wrap.append(call);
  }
  return wrap;
}

async function loadInquiries() {
  showStatus(inquiryMessage, 'Loading messages…');
  try {
    const query = inquiryStatus.value ? '?status=' + inquiryStatus.value : '';
    const inquiries = await apiGet('inquiries.php' + query);
    inquiryList.replaceChildren(
      ...inquiries.map((inquiry) => {
        const item = el('article', 'inbox-item');
        const head = el('div', 'inbox-head');
        head.append(el('strong', '', inquiry.name), el('span', 'badge', statusLabel(inquiry.status)), el('small', 'admin-muted', formatDateTime(inquiry.created_at)));
        item.append(head, el('p', 'inbox-body', inquiry.message), contactLinks(inquiry));

        if (canEdit) {
          const actions = el('div', 'admin-actions');
          for (const [status, label] of [['replied', 'Mark replied'], ['closed', 'Close'], ['new', 'Reopen']]) {
            if (status === inquiry.status) continue;
            const button = createButton(label);
            button.addEventListener('click', async () => {
              button.disabled = true;
              try {
                await apiPut('inquiries.php', { id: inquiry.id, status });
                await loadInquiries();
              } catch (error) {
                showMessage(inquiryMessage, error.message, true);
                button.disabled = false;
              }
            });
            actions.append(button);
          }
          item.append(actions);
        }
        return item;
      }),
    );
    showStatus(
      inquiryMessage,
      inquiries.length ? inquiries.length + (inquiries.length === 1 ? ' message.' : ' messages.') : 'No messages here. New Contact page messages will appear in “New”.',
    );
  } catch (error) {
    inquiryList.replaceChildren();
    showMessage(inquiryMessage, error.message, true);
  }
}

async function loadReviews() {
  showStatus(reviewMessage, 'Loading reviews…');
  try {
    const reviews = await apiGet('testimonials.php?view=all');
    reviewList.replaceChildren(
      ...reviews.map((review) => {
        const approved = review.is_approved === true || review.is_approved === 't';
        const item = el('article', 'inbox-item');
        const head = el('div', 'inbox-head');
        head.append(
          el('strong', '', review.customer_name),
          el('span', 'badge ' + (approved ? 'badge-success' : 'badge-warning'), approved ? 'Shown on website' : 'Waiting for approval'),
          el('small', 'admin-muted', '★'.repeat(review.rating) + ' · ' + formatDateTime(review.created_at)),
        );
        item.append(head, el('p', 'inbox-body', review.message));

        if (canEdit) {
          const actions = el('div', 'admin-actions');
          const choices = approved ? [['hide', 'Hide from website']] : [['approve', 'Approve']];
          choices.push(['delete', 'Delete']);
          for (const [action, label] of choices) {
            const button = createButton(label, action === 'approve' ? 'btn btn-primary btn-small' : 'btn btn-small');
            button.addEventListener('click', async () => {
              if (action === 'delete' && !window.confirm('Delete this review permanently?')) return;
              button.disabled = true;
              try {
                await apiPut('testimonials.php', { id: review.id, action });
                await loadReviews();
              } catch (error) {
                showMessage(reviewMessage, error.message, true);
                button.disabled = false;
              }
            });
            actions.append(button);
          }
          item.append(actions);
        }
        return item;
      }),
    );
    const pending = reviews.filter((review) => !(review.is_approved === true || review.is_approved === 't')).length;
    showStatus(reviewMessage, reviews.length ? `${reviews.length} reviews · ${pending} waiting for approval.` : 'No reviews yet.');
  } catch (error) {
    reviewList.replaceChildren();
    showMessage(reviewMessage, error.message, true);
  }
}

inquiryStatus.addEventListener('change', loadInquiries);

if (user && !can('website')) {
  showMessage(inquiryMessage, 'You do not have access to the website inbox.', true);
  showStatus(reviewMessage, '');
} else if (user) {
  loadInquiries();
  loadReviews();
}
