(() => {
  // Chia sẻ trạng thái điều hướng và tiện ích dùng chung cho các trang trong CRM.
  const csrf = document.querySelector('meta[name="csrf-token"]').content;
  const pages = new Map();
  const content = document.querySelector('#content');
  let currentPage = 'dashboard';

  const $ = (selector, root = document) => root.querySelector(selector);
  const modal = (id) =>
    bootstrap.Modal.getOrCreateInstance(document.getElementById(id));

  document.querySelectorAll('[data-admin-only]').forEach((element) => {
    element.hidden = document.body.dataset.userRole !== 'admin';
  });

  // Tạo API trình duyệt: mã hóa tham số, gửi CSRF token và kiểm tra phản hồi JSON.
  async function api(action, data = {}, method = 'GET') {
    const options = {
      method,
      headers: {
        'X-CSRF-Token': csrf,
      },
    };
    let url = `api.php?action=${encodeURIComponent(action)}`;

    if (method === 'GET') {
      url += `&${new URLSearchParams(data)}`;
    } else {
      options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
      options.body = new URLSearchParams({ ...data, action });
    }

    const response = await fetch(url, options);
    const result = await response.json();

    if (!result.ok) {
      throw Error(result.message || 'Có lỗi xảy ra');
    }

    return result;
  }

  // Chuyển dữ liệu động thành văn bản an toàn trước khi ghép vào HTML.
  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[character]));
  }

  // Hiển thị thông báo tạm thời bằng Bootstrap Toast.
  function toast(message, kind = 'success') {
    const id = `t${Date.now()}`;
    const markup = `
      <div id="${id}" class="toast align-items-center text-bg-${kind} border-0" role="alert">
        <div class="d-flex">
          <div class="toast-body">${esc(message)}</div>
          <button
            type="button"
            class="btn-close btn-close-white me-2 m-auto"
            data-bs-dismiss="toast"
          ></button>
        </div>
      </div>
    `;

    $('#toastHost').insertAdjacentHTML('beforeend', markup);

    const element = document.getElementById(id);
    bootstrap.Toast.getOrCreateInstance(element, { delay: 3500 }).show();
    element.addEventListener('hidden.bs.toast', () => element.remove());
  }

  // Định dạng tiền tệ, ngày giờ và ngày theo quy ước tiếng Việt.
  function money(value) {
    return new Intl.NumberFormat('vi-VN', {
      style: 'currency',
      currency: 'VND',
      maximumFractionDigits: 0,
    }).format(value || 0);
  }

  function dt(value) {
    return value
      ? new Date(value.replace(' ', 'T')).toLocaleString('vi-VN', {
          dateStyle: 'medium',
          timeStyle: 'short',
        })
      : '—';
  }

  function date(value) {
    return value ? new Date(value).toLocaleDateString('vi-VN') : '—';
  }

  // Đổi trạng thái nội bộ thành nhãn Bootstrap có màu và nội dung dễ đọc.
  function statusBadge(status) {
    const names = {
      scheduled: 'Đã lên lịch',
      confirmed: 'Đã xác nhận',
      completed: 'Hoàn tất',
      cancelled: 'Đã hủy',
      in_progress: 'Đang triển khai',
      won: 'Thành công',
      lost: 'Thất bại',
    };
    const classes = {
      completed: 'success',
      confirmed: 'primary',
      cancelled: 'secondary',
      won: 'success',
      lost: 'danger',
      in_progress: 'warning',
    };
    const color = classes[status] || 'info';

    return `
      <span class="badge rounded-pill text-bg-${color} bg-opacity-10 text-${color}">
        ${esc(names[status] || status)}
      </span>
    `;
  }

  // Trì hoãn callback đến khi người dùng ngừng thao tác trong khoảng thời gian chỉ định.
  function debounce(callback, delay) {
    let timeout;

    return (...args) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => callback(...args), delay);
    };
  }

  // Vẽ điều khiển phân trang và nối các nút với callback do từng tab cung cấp.
  function renderPagination(root, {
    total,
    page,
    perPage,
    onPageChange,
    onPageSizeChange,
  }) {
    const container = $('[data-pagination]', root);
    if (!container) {
      return;
    }

    const pageCount = Math.max(1, Math.ceil(total / perPage));
    container.innerHTML = `
      <label class="pagination-size">
        Số bản ghi/trang
        <select class="form-select form-select-sm" data-page-size>
          ${[10, 25, 50, 100].map((size) => `
            <option value="${size}" ${perPage === size ? 'selected' : ''}>
              ${size}
            </option>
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
      if (page > 1) {
        onPageChange(page - 1);
      }
    });
    $('[data-page-next]', container).addEventListener('click', () => {
      if (page < pageCount) {
        onPageChange(page + 1);
      }
    });
    $('[data-page-size]', container).addEventListener('change', (event) => {
      onPageSizeChange(Number(event.currentTarget.value));
    });
  }

  // Tải danh sách khách hàng và nhân viên song song để điền các trường chọn trong form.
  async function fillSelections(form) {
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
            ${esc(customer.name)}${
              customer.company ? ` · ${esc(customer.company)}` : ''
            }
          </option>
        `).join('');
    }

    const staffSelect = form.elements.assigned_to;

    if (staffSelect) {
      const staffMembers = users.data.filter((user) => user.role === 'staff');
      staffSelect.innerHTML = staffMembers.map((user) => `
        <option
          value="${user.id}"
          ${user.id === Number(document.body.dataset.userId) ? 'selected' : ''}
        >
          ${esc(user.name)}
        </option>
      `).join('');
    }
  }

  // Đăng ký cấu hình một trang để bộ điều hướng có thể tải và hiển thị trang đó.
  function registerPage(name, page) {
    pages.set(name, page);
  }

  // Thay vùng nội dung bằng bản sao của template HTML được yêu cầu.
  function mountTemplate(id) {
    const template = document.getElementById(id);
    if (!template) {
      throw new Error(`Không tìm thấy mẫu giao diện: ${id}`);
    }

    content.replaceChildren(template.content.cloneNode(true));
    return content;
  }

  // Chạy bước tải dữ liệu và render của trang; hiển thị lỗi ngay trong vùng nội dung.
  async function loadPage(name) {
    const page = pages.get(name);
    if (!page) {
      return;
    }

    try {
      const result = await page.load();
      await page.render(result);
    } catch (error) {
      content.innerHTML = `
        <div class="alert alert-danger">${esc(error.message)}</div>
      `;
    }
  }

  // Chuyển tab, đồng bộ URL/tiêu đề/menu và khởi động tải dữ liệu trang.
  function setPage(name) {
    if (!pages.has(name)) {
      name = 'dashboard';
    }

    currentPage = name;
    history.replaceState(null, '', `#${name}`);

    document.querySelectorAll('#mainNav .nav-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.page === name);
    });

    const page = pages.get(name);
    $('#pageEyebrow').textContent = page.eyebrow;
    $('#pageTitle').textContent = page.title;
    $('#pageSubtitle').textContent = page.subtitle;

    const action = $('#globalAction');
    action.classList.toggle('d-none', !page.create);

    if (page.create) {
      action.querySelector('span').textContent = page.create.label;
    }

    loadPage(name);
  }

  // Cập nhật badge thông báo của người dùng từ API.
  async function refreshNotif() {
    try {
      const result = await api('notification_count');
      const element = document.querySelector('.notif-count');
      element.textContent = result.count || '';
      element.classList.toggle('d-none', !result.count);
    } catch {}
  }

  // Gắn sự kiện giao diện chung, khởi tạo ngày, badge định kỳ và trang đầu tiên.
  function initialize() {
    $('#globalAction').addEventListener('click', async () => {
      const create = pages.get(currentPage)?.create;

      if (!create) {
        return;
      }

      try {
        await create.onClick();
      } catch (error) {
        toast(error.message, 'danger');
      }
    });

    document.querySelectorAll('#mainNav .nav-link').forEach((link) => {
      link.addEventListener('click', (event) => {
        event.preventDefault();
        setPage(link.dataset.page);
        document.querySelector('.sidebar').classList.remove('show');
      });
    });

    $('#menuToggle').addEventListener('click', () => {
      document.querySelector('.sidebar').classList.toggle('show');
    });

    $('#today').textContent = new Date().toLocaleDateString('vi-VN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });

    setInterval(refreshNotif, 30000);
    refreshNotif();
    setPage(location.hash.slice(1) || 'dashboard');
  }

  // Công khai các tiện ích để các module JavaScript theo tab có thể tái sử dụng.
  window.CRM = {
    $,
    admin: document.body.dataset.userRole === 'admin',
    api,
    content,
    date,
    debounce,
    dt,
    esc,
    fillSelections,
    loadPage,
    mountTemplate,
    modal,
    money,
    registerPage,
    renderPagination,
    statusBadge,
    toast,
  };
  window.setPage = setPage;
  document.addEventListener('DOMContentLoaded', initialize);
})();
