(() => {
  // Lấy các tiện ích cần thiết từ lõi CRM để tải dữ liệu và dựng nội dung.
  const { $, api, dt, esc, mountTemplate } = window.CRM;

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

  // Đăng ký tab Hoạt động với bộ điều hướng chung.
  window.CRM.registerPage('activities', {
    eyebrow: 'NHẬT KÝ',
    title: 'Hoạt động',
    subtitle: 'Cập nhật và thông báo dành cho bạn.',
    load: () => api('activity'),
    render,
  });
})();
