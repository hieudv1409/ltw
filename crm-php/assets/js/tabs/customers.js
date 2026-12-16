(() => {
  // Lấy tiện ích giao diện/dữ liệu dùng chung và khởi tạo trạng thái phân trang.
  const { $, admin, api, debounce, date, esc, modal, mountTemplate, toast, renderPagination } =
    window.CRM;
  const pagination = { page: 1, perPage: 10 };

  // Dựng bảng khách hàng, giữ bộ lọc hiện tại và gắn sự kiện tìm kiếm/phân trang.
  function render(result) {
    const query = $('#searchInput')?.value || '';
    const field = $('#searchField')?.value || '';
    const group = $('#customerGroupFilter')?.value || '';
    const root = mountTemplate('customersTemplate');
    const searchField = $('#searchField', root);
    const search = $('#searchInput', root);
    const groupFilter = $('#customerGroupFilter', root);
    const emptyState = $('[data-customer-empty]', root);

    pagination.page = result.page;
    pagination.perPage = result.per_page;
    $('[data-customer-count]', root).textContent = result.total;
    searchField.value = field;
    search.value = query;
    groupFilter.value = group;
    emptyState.classList.toggle('d-none', result.data.length > 0);
    renderPagination(root, {
      total: result.total,
      page: pagination.page,
      perPage: pagination.perPage,
      onPageChange(page) {
        pagination.page = page;
        window.CRM.loadPage('customers');
      },
      onPageSizeChange(perPage) {
        pagination.page = 1;
        pagination.perPage = perPage;
        window.CRM.loadPage('customers');
      },
    });

    const rows = result.data.map((customer) => {
      const groupClass = {
        VIP: 'tag-vip',
        'Tiềm năng': 'tag-potential',
      }[customer.customer_group] || 'tag-normal';

      return `
        <tr>
          <td>
            <div class="customer-cell">
              <span class="avatar avatar-sm">
                ${esc((customer.name || '?').slice(0, 1).toUpperCase())}
              </span>
              <div>
                <strong>${esc(customer.name)}</strong>
                <small>${esc(customer.company || 'Cá nhân')}</small>
              </div>
            </div>
          </td>
          <td>
            ${esc(customer.email || '—')}
            <small class="d-block text-secondary">${esc(customer.phone || '')}</small>
          </td>
          <td>
            <span class="tag badge rounded-pill ${groupClass}">
              ${esc(customer.customer_group || 'Chưa phân nhóm')}
            </span>
            <small class="d-block text-secondary mt-1">${esc(customer.source || '')}</small>
          </td>
          <td>
            <span class="count-pill" title="Cơ hội thành công / tổng cơ hội">
              ${esc(customer.completed_opportunity_count)}/${esc(customer.opportunity_count)}
            </span>
          </td>
          <td>${date(customer.created_at)}</td>
          <td>
            <div class="dropdown">
              <button class="btn btn-sm btn-light" data-bs-toggle="dropdown">
                <i class="bi bi-three-dots"></i>
              </button>
              <ul class="dropdown-menu dropdown-menu-end">
                <li>
                  <button class="dropdown-item" onclick="editCustomer(${customer.id})">
                    <i class="bi bi-pencil me-2"></i>Chỉnh sửa
                  </button>
                </li>
                ${admin ? `
                  <li>
                    <button
                      class="dropdown-item text-danger"
                      onclick="deleteCustomer(${customer.id})"
                    >
                      <i class="bi bi-trash me-2"></i>Xóa
                    </button>
                  </li>
                ` : ''}
              </ul>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    $('[data-customer-rows]', root).innerHTML = rows;
    search.addEventListener(
      'input',
      debounce(() => {
        pagination.page = 1;
        window.CRM.loadPage('customers');
      }, 250),
    );
    searchField.addEventListener('change', () => {
      pagination.page = 1;
      window.CRM.loadPage('customers');
    });
    groupFilter.addEventListener('change', () => {
      pagination.page = 1;
      window.CRM.loadPage('customers');
    });
    $('[data-export-customers]', root).addEventListener('click', exportCustomersToPdf);
  }

  // Tải toàn bộ khách hàng phù hợp với bộ lọc rồi tạo PDF và bản xem trước trong trình duyệt.
  async function exportCustomersToPdf(event) {
    const button = event.currentTarget;
    const previewWindow = window.open('', '_blank');

    if (!previewWindow) {
      toast('Trình duyệt đã chặn cửa sổ xem trước. Hãy cho phép cửa sổ bật lên rồi thử lại.', 'danger');
      return;
    }

    previewWindow.opener = null;
    button.disabled = true;
    const originalButtonContent = button.innerHTML;
    button.innerHTML = '<span class="spinner-border spinner-border-sm me-1" aria-hidden="true"></span>Đang chuẩn bị...';

    try {
      const jsPDF = window.jspdf?.jsPDF;
      const filters = {
        field: $('#searchField')?.value || '',
        q: $('#searchInput')?.value || '',
        group: $('#customerGroupFilter')?.value || '',
        per_page: 100,
      };
      const firstPage = await api('customers', { ...filters, page: 1 });
      const apiPageCount = Math.ceil(firstPage.total / firstPage.per_page);
      const results = [firstPage];

      for (let page = 2; page <= apiPageCount; page += 1) {
        results.push(await api('customers', { ...filters, page }));
      }

      const customers = results.flatMap((result) => result.data);
      const generatedAt = new Date().toLocaleString('vi-VN');
      const filterSummary = [
        filters.q && filters.field
          ? `Tìm theo ${filters.field === 'name' ? 'tên khách hàng' : 'công ty'}: ${filters.q}`
          : '',
        filters.group ? `Nhóm: ${filters.group}` : '',
      ].filter(Boolean).join(' · ') || 'Tất cả khách hàng';
      // Định nghĩa các cột và cách lấy dữ liệu từ đối tượng khách hàng.
      const columns = [
        { title: 'Khách hàng', getValue: (customer) => customer.name, width: 190 },
        { title: 'Công ty', getValue: (customer) => customer.company || 'Cá nhân', width: 170 },
        { title: 'Email', getValue: (customer) => customer.email || '—', width: 235 },
        { title: 'Số điện thoại', getValue: (customer) => customer.phone || '—', width: 140 },
        { title: 'Nhóm', getValue: (customer) => customer.customer_group || 'Chưa phân nhóm', width: 140 },
        { title: 'Nguồn', getValue: (customer) => customer.source || '—', width: 150 },
        { title: 'Cơ hội thành công / tổng', getValue: (customer) =>
            `${customer.completed_opportunity_count}/${customer.opportunity_count}`, width: 125 },
        { title: 'Ngày tạo', getValue: (customer) => date(customer.created_at), width: 150 },
      ];
      //Chuyển dữ liệu khách hàng thành các dòng HTML
      const rows = customers.map((customer) => `
        <tr>
          ${columns.map((column) => `<td>${esc(column.getValue(customer))}</td>`).join('')}
        </tr>
      `).join('');
      //Tạo file PDF
      const fileDate = new Date().toISOString().slice(0, 10);
      const fileName = `danh-sach-khach-hang-${fileDate}.pdf`;
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
        compress: true,
      });
      // Tính toán số trang và tạo canvas để vẽ nội dung PDF
      const pageSize = 18;
      const pageCount = Math.max(1, Math.ceil(customers.length / pageSize));
      const canvas = document.createElement('canvas');
      canvas.width = 2100;
      canvas.height = 1485;
      const context = canvas.getContext('2d');

      if (!context) {
        throw new Error('Không thể khởi tạo vùng tạo PDF.');
      }

      for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
        if (pageIndex > 0) {
          pdf.addPage('a4', 'landscape');
        }

        context.setTransform(1.5, 0, 0, 1.5, 0, 0);
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, 1400, 990);
        context.fillStyle = '#243746';
        context.font = 'bold 28px Arial, sans-serif';
        context.fillText('Danh sách khách hàng', 70, 62);
        context.fillStyle = '#586875';
        context.font = '15px Arial, sans-serif';
        context.fillText(filterSummary, 70, 96, 1260);
        context.fillText(`${customers.length} hồ sơ · Xuất lúc ${generatedAt}`, 70, 122);

        const tableX = 70;
        const tableY = 160;
        const headerHeight = 42;
        const rowHeight = 36;
        const pageCustomers = customers.slice(
          pageIndex * pageSize,
          (pageIndex + 1) * pageSize,
        );
        let columnX = tableX;

        context.fillStyle = '#edf3f5';
        context.fillRect(tableX, tableY, 1300, headerHeight);
        context.font = 'bold 13px Arial, sans-serif';
        context.fillStyle = '#243746';
        context.strokeStyle = '#d6dee4';
        context.lineWidth = 1;

        for (const column of columns) {
          context.strokeRect(columnX, tableY, column.width, headerHeight);
          context.fillText(column.title, columnX + 7, tableY + 26, column.width - 14);
          columnX += column.width;
        }

        pageCustomers.forEach((customer, rowIndex) => {
          const rowY = tableY + headerHeight + rowIndex * rowHeight;
          columnX = tableX;
          context.fillStyle = rowIndex % 2 ? '#f8fafb' : '#ffffff';
          context.fillRect(tableX, rowY, 1300, rowHeight);
          context.font = '12px Arial, sans-serif';
          context.fillStyle = '#243746';

          for (const column of columns) {
            context.strokeRect(columnX, rowY, column.width, rowHeight);
            let value = String(column.getValue(customer) ?? '');
            const maxWidth = column.width - 14;
            while (value && context.measureText(value).width > maxWidth) {
              value = `${value.slice(0, -2)}…`;
            }
            context.fillText(value, columnX + 7, rowY + 23, maxWidth);
            columnX += column.width;
          }
        });

        context.fillStyle = '#586875';
        context.font = '12px Arial, sans-serif';
        context.fillText(`Trang ${pageIndex + 1}/${pageCount}`, 70, 930);
        pdf.addImage(canvas.toDataURL('image/jpeg', 0.96), 'JPEG', 5, 3.5, 287, 203, undefined, 'FAST');
      }

      pdf.setProperties({ title: 'Danh sách khách hàng', subject: filterSummary });
      const pdfBlob = pdf.output('blob');
      if (!pdfBlob.size) {
        throw new Error('PDF tạo ra không có nội dung. Vui lòng thử lại.');
      }
// Tạo URL tạm thời cho blob PDF và hiển thị bản xem trước trong cửa sổ mới
      const pdfUrl = URL.createObjectURL(pdfBlob);
// Tạo nội dung HTML cho bản xem trước PDF
      previewWindow.document.open();
      previewWindow.document.write(`<!doctype html>
        <html lang="vi">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Xem trước PDF khách hàng</title>
          <style>
            * { box-sizing: border-box; }
            html, body { width: 100%; height: 100%; margin: 0; }
            body { display: flex; flex-direction: column; background: #e9edf0; color: #243746; font: 14px Arial, sans-serif; }
            header { display: flex; flex: 0 0 auto; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 20px; background: #fff; box-shadow: 0 1px 5px #0002; }
            h1 { margin: 0; font-size: 16px; }
            .download { flex: 0 0 auto; padding: 9px 14px; border-radius: 6px; background: #287fbd; color: #fff; font-weight: 600; text-decoration: none; }
            .download:hover { background: #206b9f; }
            main { min-height: 0; flex: 1; overflow: auto; padding: 24px; }
            .summary { margin: 0 auto 16px; max-width: 1400px; color: #586875; }
            .table-wrap { max-width: 1400px; margin: 0 auto; overflow: auto; background: #fff; box-shadow: 0 2px 12px #0001; }
            table { width: 100%; border-collapse: collapse; background: #fff; }
            th, td { padding: 10px 12px; border: 1px solid #d6dee4; text-align: left; white-space: nowrap; }
            th { position: sticky; top: 0; background: #edf3f5; }
          </style>
        </head>
        <body>
          <header>
            <h1>Xem trước PDF khách hàng</h1>
            <a class="download" id="downloadPdf">Tải xuống</a>
          </header>
          <main>
            <p class="summary">${esc(filterSummary)} · ${customers.length} hồ sơ · Xuất lúc ${esc(generatedAt)}</p>
            <div class="table-wrap">
              <table>
                <thead><tr>${columns.map((column) => `<th>${esc(column.title)}</th>`).join('')}</tr></thead>
                <tbody>${rows || `<tr><td colspan="${columns.length}">Không có khách hàng phù hợp.</td></tr>`}</tbody>
              </table>
            </div>
          </main>
        </body>
        </html>`);
      previewWindow.document.close();
      // Gắn liên kết tải xuống PDF vào nút trong bản xem trước
      const downloadLink = previewWindow.document.getElementById('downloadPdf');
      downloadLink.href = pdfUrl;
      downloadLink.download = fileName;
      const cleanup = window.setInterval(() => {
        if (previewWindow.closed) {
          window.clearInterval(cleanup);
          URL.revokeObjectURL(pdfUrl);
        }
      }, 1000);
    } catch (error) {
      if (!previewWindow.closed) {
        previewWindow.document.body.innerHTML = `
          <main style="max-width:640px;margin:15vh auto;padding:24px;color:#842029;font:15px Arial,sans-serif">
            <h1>Không thể tạo bản xem trước PDF</h1>
            <p>${esc(error.message)}</p>
          </main>
        `;
      }
      toast(error.message, 'danger');
    } finally {
      button.disabled = false;
      button.innerHTML = originalButtonContent;
    }
  }

  // Đưa form về trạng thái trống và mở modal ở chế độ tạo mới.
  function openCustomerModal() {
    const form = $('#customerForm');
    form.reset();
    form.elements.id.value = '';
    $('.modal-title', form.closest('.modal')).textContent = 'Thêm khách hàng';
    modal('customerModal').show();
  }

  // Lấy hồ sơ từ API, điền vào form và mở modal ở chế độ chỉnh sửa.
  async function editCustomer(id) {
    try {
      const result = await api('customer_get', { id });
      const form = $('#customerForm');

      for (const [key, value] of Object.entries(result.data)) {
        if (form.elements[key]) {
          form.elements[key].value = value || '';
        }
      }

      $('.modal-title', form.closest('.modal')).textContent =
        'Chỉnh sửa khách hàng';
      modal('customerModal').show();
    } catch (error) {
      toast(error.message, 'danger');
    }
  }

  // Yêu cầu xác nhận, gửi lệnh xóa mềm và tải lại danh sách khách hàng.
  async function deleteCustomer(id) {
    if (!confirm('Xóa khách hàng này? Hồ sơ sẽ được chuyển vào thùng rác.')) {
      return;
    }

    try {
      const result = await api('customer_delete', { id }, 'POST');
      toast(result.message);
      window.CRM.loadPage('customers');
    } catch (error) {
      toast(error.message, 'danger');
    }
  }

  // Gửi dữ liệu form để tạo/cập nhật, sau đó thông báo và làm mới danh sách.
  $('#customerForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    try {
      const result = await api(
        'customer_save',
        Object.fromEntries(new FormData(event.currentTarget)),
        'POST',
      );
      modal('customerModal').hide();
      toast(result.message);

      if (location.hash === '#customers') {
        window.CRM.loadPage('customers');
      }
    } catch (error) {
      toast(error.message, 'danger');
    }
  });

  // Công khai các handler dùng trong hàng bảng và đăng ký trang Khách hàng.
  window.editCustomer = editCustomer;
  window.deleteCustomer = deleteCustomer;
  window.CRM.openCustomerModal = openCustomerModal;

  window.CRM.registerPage('customers', {
    eyebrow: 'DANH BẠ',
    title: 'Khách hàng',
    subtitle: 'Quản lý hồ sơ và xây dựng mối quan hệ bền vững.',
    load: () => api('customers', {
      field: $('#searchField')?.value || '',
      q: $('#searchInput')?.value || '',
      group: $('#customerGroupFilter')?.value || '',
      page: pagination.page,
      per_page: pagination.perPage,
    }),
    render,
    create: {
      label: 'Thêm khách hàng',
      onClick: openCustomerModal,
    },
  });
})();
