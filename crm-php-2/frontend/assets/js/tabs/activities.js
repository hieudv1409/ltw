import { $, api, dt, esc, mountTemplate, toast } from '../core.js';

  // Hiển thị hoạt động hoặc trạng thái rỗng trong template của tab.
  function render(result) {
    const root = mountTemplate('activitiesTemplate');
    const list = $('[data-activity-list]', root);
    $('[data-activity-empty]', root).classList.toggle(
      'd-none',
      result.data.length > 0,
    );

    list.innerHTML = result.data.map((activity) => `
      <div class="activity-item">
        <span class="activity-icon">
          <i class="bi ${
            activity.type === 'notification' ? 'bi-bell' : 'bi-chat-left-text'
          }"></i>
        </span>
        <div>
          <strong>
            ${esc(activity.type === 'notification' ? 'Thông báo lịch hẹn' : activity.type)}
            · ${esc(activity.customer_name)}
          </strong>
          <p>${esc(activity.content)}</p>
          <small>${dt(activity.created_at)} · ${esc(activity.user_name || '')}</small>
        </div>
      </div>
    `).join('');
  }

async function loadActivities() {
  try {
    render(await api('activity'));
  } catch (error) {
    $('#content').innerHTML = `<div class="alert alert-danger">${esc(error.message)}</div>`;
    toast(error.message, 'danger');
  }
}

loadActivities();
