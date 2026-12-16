(() => {
  // Lấy tiện ích CRM và khởi tạo trạng thái phân trang/nhãn trạng thái của tab.
  const {
    $,
    api,
    debounce,
    dt,
    esc,
    fillSelections,
    modal,
    mountTemplate,
    toast,
    renderPagination,
  } = window.CRM;
  const pagination = { page: 1, perPage: 10 };
  const statuses = {
    scheduled: 'Đã lên lịch',
    confirmed: 'Đã xác nhận',
    completed: 'Hoàn tất',
    cancelled: 'Đã hủy',
  };
  const statusColorClasses = [
    'appointment-status-scheduled',
    'appointment-status-confirmed',
    'appointment-status-completed',
    'appointment-status-cancelled',
  ];

  // Đồng bộ màu của menu trạng thái với giá trị đang được chọn.
  function updateStatusColor(select) {
    select.classList.remove(...statusColorClasses);
    select.classList.add(`appointment-status-${select.value}`);
  }

  // Dựng danh sách, phân trang, bộ lọc và nối các sự kiện cập nhật trạng thái.
  function render(result) {
    const query = $('#appointmentSearchInput')?.value || '';
    const field = $('#appointmentSearchField')?.value || '';
    const status = $('#appointmentStatusFilter')?.value || '';
    const root = mountTemplate('appointmentsTemplate');
    const searchInput = $('#appointmentSearchInput', root);
    const searchField = $('#appointmentSearchField', root);
    const statusFilter = $('#appointmentStatusFilter', root);

    pagination.page = result.page;
    pagination.perPage = result.per_page;
    $('[data-appointment-count]', root).textContent = result.total;
    $('[data-appointment-empty]', root).classList.toggle(
      'd-none',
      result.data.length > 0,
    );
    searchInput.value = query;
    searchField.value = field;
    statusFilter.value = status;
    renderPagination(root, {
      total: result.total,
      page: pagination.page,
      perPage: pagination.perPage,
      onPageChange(page) {
        pagination.page = page;
        window.CRM.loadPage('appointments');
      },
      onPageSizeChange(perPage) {
        pagination.page = 1;
        pagination.perPage = perPage;
        window.CRM.loadPage('appointments');
      },
    });

    const rows = result.data.map((appointment) => `
      <tr>
        <td class="fw-semibold">
          ${esc(appointment.title)}
          <small class="d-block text-secondary">${esc(appointment.type)}</small>
        </td>
        <td>${esc(appointment.customer_name)}</td>
        <td>${esc(appointment.staff_name || '—')}</td>
        <td>${dt(appointment.starts_at)}</td>
        <td>${dt(appointment.ends_at)}</td>
        <td>
          <select
            class="form-select form-select-sm appointment-status"
            data-appointment-id="${appointment.id}"
            aria-label="Trạng thái lịch hẹn ${esc(appointment.title)}"
          >
            ${Object.entries(statuses).map(([value, label]) => `
              <option value="${value}" ${appointment.status === value ? 'selected' : ''}>
                ${label}
              </option>
            `).join('')}
          </select>
        </td>
      </tr>
    `).join('');

    $('[data-appointment-rows]', root).innerHTML = rows;
    root.querySelectorAll('.appointment-status').forEach((select) => {
      updateStatusColor(select);
      select.addEventListener('change', async () => {
        const previousStatus = select.dataset.previousStatus || select.value;
        updateStatusColor(select);
        select.disabled = true;

        try {
          const result = await api('appointment_status_update', {
            id: select.dataset.appointmentId,
            status: select.value,
          }, 'POST');
          select.dataset.previousStatus = select.value;
          toast(result.message);
        } catch (error) {
          select.value = previousStatus;
          updateStatusColor(select);
          toast(error.message, 'danger');
        } finally {
          select.disabled = false;
        }
      });
      select.dataset.previousStatus = select.value;
    });
    searchInput.addEventListener(
      'input',
      debounce(() => {
        pagination.page = 1;
        window.CRM.loadPage('appointments');
      }, 250),
    );
    searchField.addEventListener('change', () => {
      pagination.page = 1;
      window.CRM.loadPage('appointments');
    });
    statusFilter.addEventListener('change', () => {
      pagination.page = 1;
      window.CRM.loadPage('appointments');
    });
  }

  // Gửi biểu mẫu tạo lịch hẹn, đóng modal và làm mới danh sách sau khi lưu.
  $('#appointmentForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    try {
      const result = await api(
        'appointment_save',
        Object.fromEntries(new FormData(event.currentTarget)),
        'POST',
      );
      modal('appointmentModal').hide();
      toast(result.message);

      if (location.hash === '#appointments') {
        window.CRM.loadPage('appointments');
      }
    } catch (error) {
      toast(error.message, 'danger');
    }
  });

  // Khai báo cách tải, render và mở form tạo lịch hẹn cho bộ điều hướng.
  window.CRM.registerPage('appointments', {
    eyebrow: 'LỊCH LÀM VIỆC',
    title: 'Lịch hẹn',
    subtitle: 'Sắp xếp các lần tương tác với khách hàng.',
    load: () => api('appointments', {
      field: $('#appointmentSearchField')?.value || '',
      q: $('#appointmentSearchInput')?.value || '',
      status: $('#appointmentStatusFilter')?.value || '',
      page: pagination.page,
      per_page: pagination.perPage,
    }),
    render,
    create: {
      label: 'Tạo lịch hẹn',
      async onClick() {
        const form = $('#appointmentForm');
        form.reset();
        await fillSelections(form);
        modal('appointmentModal').show();
      },
    },
  });
})();
