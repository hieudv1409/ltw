<?php
return [
    // Tìm kiếm/lọc khách hàng chưa xóa, tính nhóm theo cơ hội và trả dữ liệu phân trang.
    'customers' => static function (PDO $pdo, array $me): never {
        $fields = ['name' => 'c.name', 'company' => 'c.company'];
        $field = $_GET['field'] ?? '';
        $column = is_string($field) ? ($fields[$field] ?? null) : null;
        $query = trim(is_string($_GET['q'] ?? null) ? $_GET['q'] : '');
        $like = "%$query%";
        $conditions = ['c.deleted_at IS NULL'];
        $params = [];
        
        $from = ' FROM customers c' . customer_opportunity_summary_join();
        if ($query !== '' && $column !== null) {
            $conditions[] = "$column LIKE ?";
            $params[] = $like;
        }

        $group = $_GET['group'] ?? '';
        if (is_string($group) && in_array($group, ['Bình thường', 'Tiềm năng', 'VIP'], true)) {
            $conditions[] = customer_group_sql_expression() . '=?';
            $params[] = $group;
        }
        $where = ' WHERE ' . implode(' AND ', $conditions);
        $count = $pdo->prepare(
            'SELECT COUNT(*)' . $from . $where
        );
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        [$page, $perPage] = pagination_params(500);
        $page = min($page, max(1, (int) ceil($total / $perPage)));
        $offset = ($page - 1) * $perPage;
        $stmt = $pdo->prepare(
            'SELECT c.*,
                COALESCE(customer_opportunities.opportunity_count, 0) opportunity_count,
                COALESCE(customer_opportunities.completed_opportunity_count, 0) completed_opportunity_count,
                ' . customer_group_sql_expression() . ' customer_group'
            . $from . $where . '
            ORDER BY c.created_at DESC LIMIT ? OFFSET ?'
        );
        foreach ($params as $index => $param) {
            $stmt->bindValue($index + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $perPage, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        $customers = $stmt->fetchAll();
        json_response([
            'ok' => true,
            'data' => $customers,
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
        ]);
    },
    // Tạo mới hoặc cập nhật hồ sơ tùy theo việc request có gửi ID hay không.
    'customer_save' => static function (PDO $pdo, array $me): never {
        $id = (int) input('id');
        $name = input('name');

        if (!$name) {
            json_response(['ok' => false, 'message' => 'Tên khách hàng là bắt buộc.'], 422);
        }

        $data = [
            $name,
            input('company'),
            input('email'),
            input('phone'),
            input('date_of_birth') ?: null,
            input('address'),
            input('source'),
        ];

        if ($id) {
            $stmt = $pdo->prepare(
                'UPDATE customers
                SET name=?,company=?,email=?,phone=?,date_of_birth=?,address=?,source=?,updated_at=NOW()
                WHERE id=? AND deleted_at IS NULL'
            );
            $stmt->execute([...$data, $id]);
        } else {
            $stmt = $pdo->prepare(
                'INSERT INTO customers(name,company,email,phone,date_of_birth,address,source,created_at,updated_at)
                VALUES(?,?,?,?,?,?,?,NOW(),NOW())'
            );
            $stmt->execute($data);
            $id = (int) $pdo->lastInsertId();
        }

        json_response(['ok' => true, 'message' => 'Đã lưu khách hàng.', 'id' => $id]);
    },
    // Chỉ admin được xóa hồ sơ bằng cách ghi thời điểm vào deleted_at.
    'customer_delete' => static function (PDO $pdo, array $me): never {
        if (!is_admin()) {
            json_response(['ok' => false, 'message' => 'Chỉ admin được xóa khách hàng.'], 403);
        }

        $stmt = $pdo->prepare(
            'UPDATE customers SET deleted_at=NOW() WHERE id=? AND deleted_at IS NULL'
        );
        $stmt->execute([(int) input('id')]);
        json_response(['ok' => true, 'message' => 'Đã chuyển khách hàng vào thùng rác.']);
    },
    // Lấy chi tiết một khách hàng chưa bị xóa để điền vào form chỉnh sửa.
    'customer_get' => static function (PDO $pdo, array $me): never {
        $stmt = $pdo->prepare(
            'SELECT c.*,
                COALESCE(customer_opportunities.opportunity_count, 0) opportunity_count,
                COALESCE(customer_opportunities.completed_opportunity_count, 0) completed_opportunity_count,
                ' . customer_group_sql_expression() . ' customer_group
            FROM customers c' . customer_opportunity_summary_join() . '
            WHERE c.id=? AND c.deleted_at IS NULL'
        );
        $stmt->execute([(int) ($_GET['id'] ?? 0)]);
        $customer = $stmt->fetch();
        json_response(['ok' => true, 'data' => $customer]);
    },
];

// Tạo phần JOIN tổng hợp tổng số cơ hội và số cơ hội thành công theo khách hàng.
function customer_opportunity_summary_join(): string
{
    return " LEFT JOIN (
        SELECT customer_id,
            COUNT(*) opportunity_count,
            SUM(CASE WHEN stage='won' THEN 1 ELSE 0 END) completed_opportunity_count
        FROM opportunities
        GROUP BY customer_id
    ) customer_opportunities ON customer_opportunities.customer_id=c.id";
}

// Xếp loại khách hàng dựa trên số cơ hội thành công: thường, tiềm năng hoặc VIP.
function customer_group_sql_expression(): string
{
    $completedCount = 'COALESCE(customer_opportunities.completed_opportunity_count, 0)';

    return "CASE
        WHEN $completedCount >= 2 THEN 'VIP'
        WHEN $completedCount = 1 THEN 'Tiềm năng'
        ELSE 'Bình thường'
    END";
}
