const csrf = document.querySelector('meta[name="csrf-token"]').content;

export const $ = (selector, root = document) => root.querySelector(selector);
export const admin = document.body.dataset.userRole === 'admin';
export const modal = (id) =>
  bootstrap.Modal.getOrCreateInstance(document.getElementById(id));

document.querySelectorAll('[data-admin-only]').forEach((element) => {
  element.hidden = !admin;
});

export async function api(action, data = {}, method = 'GET') {
  const options = { method, headers: { 'X-CSRF-Token': csrf } };
  let url = `api.php?action=${encodeURIComponent(action)}`;

  if (method === 'GET') {
    url += `&${new URLSearchParams(data)}`;
  } else {
    options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    options.body = new URLSearchParams({ ...data, action });
  }

  const response = await fetch(url, options);
  let result;
  try {
    result = await response.json();
  } catch {
    throw Error('Máy chủ trả về phản hồi không hợp lệ.');
  }

  if (!response.ok || !result?.ok) {
    throw Error(result?.message || `Yêu cầu thất bại (${response.status}).`);
  }
  return result;
}

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character]));
}

export function toast(message, kind = 'success') {
  const id = `t${Date.now()}`;
  $('#toastHost').insertAdjacentHTML('beforeend', `
    <div id="${id}" class="toast align-items-center text-bg-${kind} border-0" role="alert">
      <div class="d-flex">
        <div class="toast-body">${esc(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
      </div>
    </div>
  `);
  const element = document.getElementById(id);
  bootstrap.Toast.getOrCreateInstance(element, { delay: 3500 }).show();
  element.addEventListener('hidden.bs.toast', () => element.remove());
}

export function money(value) {
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value || 0);
}

export function dt(value) {
  return value
    ? new Date(value.replace(' ', 'T')).toLocaleString('vi-VN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '—';
}

export function date(value) {
  return value ? new Date(value).toLocaleDateString('vi-VN') : '—';
}

export function statusBadge(status) {
  const names = {
    scheduled: 'Đã lên lịch',
    confirmed: 'Đã xác nhận',
    completed: 'Hoàn tất',
    cancelled: 'Đã hủy',
    in_progress: 'Đang triển khai',
    won: 'Thành công',
    lost: 'Thất bại',
  };
  const colors = {
    completed: 'success',
    confirmed: 'primary',
    cancelled: 'secondary',
    won: 'success',
    lost: 'danger',
    in_progress: 'warning',
  };
  const color = colors[status] || 'info';
  return `<span class="badge rounded-pill text-bg-${color} bg-opacity-10 text-${color}">${esc(names[status] || status)}</span>`;
}

export function debounce(callback, delay) {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => callback(...args), delay);
  };
}

export function renderPagination(root, {
  total,
  page,
  perPage,
  onPageChange,
  onPageSizeChange,
}) {
  const container = $('[data-pagination]', root);
  if (!container) return;

  const pageCount = Math.max(1, Math.ceil(total / perPage));
  container.innerHTML = `
    <label class="pagination-size">
      Số bản ghi/trang
      <select class="form-select form-select-sm" data-page-size>
        ${[10, 25, 50, 100].map((size) => `
          <option value="${size}" ${perPage === size ? 'selected' : ''}>${size}</option>
        `).join('')}
      </select>
    </label>
    <div class="pagination-controls">
      <button type="button" class="btn btn-sm btn-light" data-page-prev aria-label="Trang trước">&lt;</button>
      <span aria-live="polite">${page}/${pageCount}</span>
      <button type="button" class="btn btn-sm btn-light" data-page-next aria-label="Trang sau">&gt;</button>
    </div>
  `;
  $('[data-page-prev]', container).disabled = page <= 1;
  $('[data-page-next]', container).disabled = page >= pageCount;
  $('[data-page-prev]', container).addEventListener('click', () => {
    if (page > 1) onPageChange(page - 1);
  });
  $('[data-page-next]', container).addEventListener('click', () => {
    if (page < pageCount) onPageChange(page + 1);
  });
  $('[data-page-size]', container).addEventListener('change', (event) => {
    onPageSizeChange(Number(event.currentTarget.value));
  });
}

export async function fillSelections(form) {
  const [customers, users] = await Promise.all([
    api('customers'),
    api('staff'),
  ]);
  const customerSelect = form.elements.customer_id;
  if (customerSelect) {
    customerSelect.innerHTML =
      '<option value="">Chọn khách hàng</option>' +
      customers.data.map((customer) => `
        <option value="${customer.id}">
          ${esc(customer.name)}${customer.company ? ` · ${esc(customer.company)}` : ''}
        </option>
      `).join('');
  }

  const staffSelect = form.elements.assigned_to;
  if (staffSelect) {
    staffSelect.innerHTML = users.data
      .filter((user) => user.role === 'staff')
      .map((user) => `
        <option value="${user.id}" ${user.id === Number(document.body.dataset.userId) ? 'selected' : ''}>
          ${esc(user.name)}
        </option>
      `).join('');
  }
}

export function mountTemplate(id) {
  const template = document.getElementById(id);
  if (!template) throw new Error(`Không tìm thấy mẫu giao diện: ${id}`);
  const content = $('#content');
  content.replaceChildren(template.content.cloneNode(true));
  return content;
}

async function refreshNotifications() {
  try {
    const result = await api('notification_count');
    const badge = $('.notif-count');
    badge.textContent = result.count || '';
    badge.classList.toggle('d-none', !result.count);
  } catch (error) {
    console.warn('Không thể cập nhật số thông báo.', error);
  }
}

document.querySelectorAll('.nav-link[data-page]').forEach((link) => {
  link.classList.toggle('active', link.dataset.page === document.body.dataset.page);
});
$('#menuToggle')?.addEventListener('click', () => $('.sidebar').classList.toggle('show'));
$('#today').textContent = new Date().toLocaleDateString('vi-VN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
refreshNotifications();
setInterval(refreshNotifications, 30000);
