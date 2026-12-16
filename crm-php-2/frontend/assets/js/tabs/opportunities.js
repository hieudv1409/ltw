import {
  $,
  admin,
  api,
  debounce,
  date,
  esc,
  fillSelections,
  modal,
  money,
  mountTemplate,
  toast,
  renderPagination,
} from '../core.js';
  const pagination = { page: 1, perPage: 10 };
  const stages = {
    in_progress: 'Đang triển khai',
    won: 'Thành công',
    lost: 'Thất bại',
  };
  const priorities = {
    low: 'Thấp',
    medium: 'Trung bình',
    high: 'Cao',
  };
  const opportunityColorClasses = {
    stage: ['opportunity-stage-in_progress', 'opportunity-stage-won', 'opportunity-stage-lost'],
    priority: ['opportunity-priority-low', 'opportunity-priority-medium', 'opportunity-priority-high'],
  };
  const priorityBadgeClasses = {
    low: 'opportunity-priority-low',
    medium: 'opportunity-priority-medium',
    high: 'opportunity-priority-high',
  };

  // Đổi class màu của menu giai đoạn hoặc độ ưu tiên theo giá trị hiện tại.
  function updateOpportunitySelectColor(select, type) {
    select.classList.remove(...opportunityColorClasses[type]);
    select.classList.add(`opportunity-${type}-${select.value}`);
  }

  // Render danh sách và bộ lọc; gắn xử lý cập nhật trạng thái/ưu tiên tại từng dòng.
  function render(result) {
    const query = $('#opportunitySearchInput')?.value || '';
    const field = $('#opportunitySearchField')?.value || '';
    const priority = $('#opportunityPriorityFilter')?.value || '';
    const stage = $('#opportunityStageFilter')?.value || '';
    const root = mountTemplate('opportunitiesTemplate');
    const searchInput = $('#opportunitySearchInput', root);
    const searchField = $('#opportunitySearchField', root);
    const priorityFilter = $('#opportunityPriorityFilter', root);
    const stageFilter = $('#opportunityStageFilter', root);

    pagination.page = result.page;
    pagination.perPage = result.per_page;
    $('[data-opportunity-count]', root).textContent = result.total;
    $('[data-opportunity-empty]', root).classList.toggle(
      'd-none',
      result.data.length > 0,
    );
    searchInput.value = query;
    searchField.value = field;
    priorityFilter.value = priority;
    stageFilter.value = stage;
    renderPagination(root, {
      total: result.total,
      page: pagination.page,
      perPage: pagination.perPage,
      onPageChange(page) {
        pagination.page = page;
        loadOpportunities();
      },
      onPageSizeChange(perPage) {
        pagination.page = 1;
        pagination.perPage = perPage;
        loadOpportunities();
      },
    });

    const rows = result.data.map((opportunity) => `
      <tr>
        <td class="fw-semibold">${esc(opportunity.title)}</td>
        <td>${esc(opportunity.customer_name)}</td>
        <td>${esc(opportunity.staff_name || '—')}</td>
        <td>${money(opportunity.value)}</td>
        <td>
          <select
            class="form-select form-select-sm opportunity-stage"
            data-opportunity-id="${opportunity.id}"
            aria-label="Giai đoạn cơ hội ${esc(opportunity.title)}"
          >
            ${Object.entries(stages).map(([value, label]) => `
              <option value="${value}" ${opportunity.stage === value ? 'selected' : ''}>
                ${label}
              </option>
            `).join('')}
          </select>
        </td>
        <td>
          ${admin ? `
            <select
              class="form-select form-select-sm opportunity-priority"
              data-opportunity-id="${opportunity.id}"
              aria-label="Độ ưu tiên cơ hội ${esc(opportunity.title)}"
            >
              ${Object.entries(priorities).map(([value, label]) => `
                <option value="${value}" ${opportunity.priority === value ? 'selected' : ''}>
                  ${label}
                </option>
              `).join('')}
            </select>
          ` : `
            <span class="tag opportunity-priority-badge ${priorityBadgeClasses[opportunity.priority] || ''}">
              ${esc(priorities[opportunity.priority] || opportunity.priority)}
            </span>
          `}
        </td>
        <td>${date(opportunity.expected_close)}</td>
      </tr>
    `).join('');

    $('[data-opportunity-rows]', root).innerHTML = rows;
    root.querySelectorAll('.opportunity-stage').forEach((select) => {
      updateOpportunitySelectColor(select, 'stage');
      select.addEventListener('change', async () => {
        const previousStage = select.dataset.previousStage || select.value;
        updateOpportunitySelectColor(select, 'stage');
        select.disabled = true;

        try {
          const result = await api('opportunity_stage_update', {
            id: select.dataset.opportunityId,
            stage: select.value,
          }, 'POST');
          select.dataset.previousStage = select.value;
          toast(result.message);
        } catch (error) {
          select.value = previousStage;
          updateOpportunitySelectColor(select, 'stage');
          toast(error.message, 'danger');
        } finally {
          select.disabled = false;
        }
      });
      select.dataset.previousStage = select.value;
    });
    root.querySelectorAll('.opportunity-priority').forEach((select) => {
      updateOpportunitySelectColor(select, 'priority');
      select.addEventListener('change', async () => {
        const previousPriority = select.dataset.previousPriority || select.value;
        updateOpportunitySelectColor(select, 'priority');
        select.disabled = true;

        try {
          const result = await api('opportunity_priority_update', {
            id: select.dataset.opportunityId,
            priority: select.value,
          }, 'POST');
          select.dataset.previousPriority = select.value;
          toast(result.message);
        } catch (error) {
          select.value = previousPriority;
          updateOpportunitySelectColor(select, 'priority');
          toast(error.message, 'danger');
        } finally {
          select.disabled = false;
        }
      });
      select.dataset.previousPriority = select.value;
    });
    searchInput.addEventListener(
      'input',
      debounce(() => {
        pagination.page = 1;
        loadOpportunities();
      }, 250),
    );
    searchField.addEventListener('change', () => {
      pagination.page = 1;
      loadOpportunities();
    });
    [priorityFilter, stageFilter].forEach((filter) => {
      filter.addEventListener('change', () => {
        pagination.page = 1;
        loadOpportunities();
      });
    });
  }

  // Gửi biểu mẫu tạo cơ hội mới và tải lại bảng sau khi lưu thành công.
  $('#opportunityForm').addEventListener('submit', async (event) => {
    event.preventDefault();

    try {
      const result = await api('opportunity_save',Object.fromEntries(new FormData(event.currentTarget)),
        'POST',);
      modal('opportunityModal').hide();
      toast(result.message);

      loadOpportunities();
    } catch (error) {
      toast(error.message, 'danger');
    }
  });

$('#createOpportunity').addEventListener('click', async () => {
  const form = $('#opportunityForm');
  form.reset();
  await fillSelections(form);
  modal('opportunityModal').show();
});

async function loadOpportunities() {
  try {
    const result = await api('opportunities', {
      field: $('#opportunitySearchField')?.value || '',
      q: $('#opportunitySearchInput')?.value || '',
      priority: $('#opportunityPriorityFilter')?.value || '',
      stage: $('#opportunityStageFilter')?.value || '',
      page: pagination.page,
      per_page: pagination.perPage,
    });
    render(result);
  } catch (error) {
    $('#content').innerHTML = `<div class="alert alert-danger">${esc(error.message)}</div>`;
    toast(error.message, 'danger');
  }
}

loadOpportunities();
