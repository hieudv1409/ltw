(() => {
  // Dùng các helper CRM để truy vấn dữ liệu và render các thành phần dashboard.
  const { $, api, dt, esc, mountTemplate, statusBadge } = window.CRM;

  // Tính tỷ lệ các trạng thái, dựng hình tròn CSS và chú giải của một biểu đồ.
  function renderChart(root, { title, data, labels, colors }) {
    const template = document.getElementById('dashboardChartTemplate');
    const card = template.content.firstElementChild.cloneNode(true);
    const total = Object.values(data).reduce((sum, count) => sum + count, 0);
    const graphic = $('[data-chart-graphic]', card);
    const legend = $('[data-chart-legend]', card);
    let angle = 0;
    const slices = [];

    Object.entries(labels).forEach(([key, label]) => {
      const count = data[key] || 0;
      const endAngle = total ? angle + (count / total) * 360 : angle;
      if (count > 0) {
        slices.push(`${colors[key]} ${angle}deg ${endAngle}deg`);
      }
      angle = endAngle;
    });

    graphic.style.background = slices.length
      ? `conic-gradient(${slices.join(', ')})`
      : 'conic-gradient(#e9eff1 0deg 360deg)';
    graphic.setAttribute('aria-label', `${title}: ${total} bản ghi`);
    $('[data-chart-title]', card).textContent = title;
    legend.innerHTML = Object.entries(labels).map(([key, label]) => {
      const count = data[key] || 0;
      const percentage = total ? Math.round((count / total) * 100) : 0;
      return `
        <li>
          <span class="chart-legend-label">
            <span class="chart-legend-dot" style="--chart-color:${colors[key]}"></span>
            ${esc(label)}
          </span>
          <strong>${count} <small>${percentage}%</small></strong>
        </li>
      `;
    }).join('');

    $('[data-dashboard-charts]', root).append(card);
  }

  // Dựng thẻ thống kê, hai biểu đồ và bảng lịch hẹn sắp tới.
  function render(result) {
    const root = mountTemplate('dashboardTemplate');
    const stats = [
      ['customers', 'Khách hàng', 'bi-people', 'blue'],
      ['opportunities', 'Cơ hội bán hàng', 'bi-graph-up-arrow', 'violet'],
      ['appointments', 'Lịch hẹn sắp tới', 'bi-calendar-check', 'orange'],
    ];
    const statTemplate = document.getElementById('dashboardStatTemplate');
    const statContainer = $('[data-dashboard-stats]', root);

    stats.forEach(([key, label, icon, color]) => {
      const card = statTemplate.content.firstElementChild.cloneNode(true);
      $('[data-stat-label]', card).textContent = label;
      $('[data-stat-value]', card).textContent = result.stats[key];
      $('[data-stat-icon]', card).classList.add(color);
      $('i', card).className = `bi ${icon}`;
      statContainer.append(card);
    });

    renderChart(root, {
      title: 'Cơ hội bán hàng',
      data: result.charts.opportunities,
      labels: {
        lost: 'Thất bại',
        in_progress: 'Đang triển khai',
        won: 'Thành công',
      },
      colors: {
        lost: '#e65f78',
        in_progress: '#438fe0',
        won: '#35b985',
      },
    });
    renderChart(root, {
      title: 'Lịch hẹn',
      data: result.charts.appointments,
      labels: {
        scheduled: 'Đã lên lịch',
        completed: 'Hoàn thành',
        cancelled: 'Bị hủy',
      },
      colors: {
        scheduled: '#438fe0',
        completed: '#35b985',
        cancelled: '#e65f78',
      },
    });

    const appointmentContainer = $('[data-dashboard-appointments]', root);
    if (!result.appointments.length) {
      appointmentContainer.innerHTML = `
        <div class="empty-state">
          <i class="bi bi-calendar2-check"></i>
          <strong>Chưa có lịch hẹn sắp tới</strong>
          <span>Tạo một lịch hẹn để bắt đầu.</span>
        </div>
      `;
      return;
    }

    const rows = result.appointments.map((appointment) => `
      <tr>
        <td class="fw-semibold">${esc(appointment.title)}</td>
        <td>${esc(appointment.customer_name)}</td>
        <td>${esc(appointment.staff_name || '—')}</td>
        <td>${dt(appointment.starts_at)}</td>
        <td>${statusBadge(appointment.status)}</td>
      </tr>
    `).join('');

    appointmentContainer.innerHTML = `
      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead>
            <tr>
              <th>Tiêu đề</th>
              <th>Khách hàng</th>
              <th>Nhân viên</th>
              <th>Thời gian</th>
              <th>Trạng thái</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    `;
  }

  // Đăng ký dashboard; dữ liệu được tải qua API trước khi render.
  window.CRM.registerPage('dashboard', {
    eyebrow: 'TỔNG QUAN',
    title: 'Tổng quan',
    subtitle: 'Theo dõi hoạt động kinh doanh của bạn.',
    load: () => api('dashboard'),
    render,
  });
})();
