<?php
return [
    // Lấy danh sách khách hàng, áp dụng tìm kiếm/lọc và phân trang.
    'customers' => static function (PDO $pdo, array $me): never {
        // Chỉ cho phép tìm theo các cột này.
        $searchColumns = [
            'name' => 'c.name',
            'company' => 'c.company',
        ];
        $field = $_GET['field'] ?? '';
        $column = is_string($field) ? ($searchColumns[$field] ?? null) : null;
        $query = $_GET['q'] ?? '';
        $query = is_string($query) ? trim($query) : '';

        $conditions = ['c.deleted_at IS NULL'];
        $params = [];

        // Chỉ tìm khi có từ khóa và trường tìm kiếm hợp lệ.
        if ($query !== '' && $column !== null) {
            $conditions[] = "$column LIKE ?";
            $params[] = "%$query%";
        }

        // Nhóm được tính từ số cơ hội thành công của khách hàng.
        $group = $_GET['group'] ?? '';
        $validGroups = ['Bình thường', 'Tiềm năng', 'VIP'];
        if (is_string($group) && in_array($group, $validGroups, true)) {
            $conditions[] = customer_group_sql_expression() . ' = ?';
            $params[] = $group;
        }

        $from = ' FROM customers c' . customer_opportunity_summary_join();
        $where = ' WHERE ' . implode(' AND ', $conditions);
        $groupExpression = customer_group_sql_expression();

        $result = paginated_query(
            $pdo,
            // Dùng cùng bộ lọc để đếm tổng số kết quả và lấy dữ liệu trang.
            'SELECT COUNT(*)' . $from . $where,
            'SELECT c.*,
                    COALESCE(customer_opportunities.opportunity_count, 0) AS opportunity_count,
                    COALESCE(customer_opportunities.completed_opportunity_count, 0) AS completed_opportunity_count,
                    ' . $groupExpression . ' AS customer_group'
                . $from . $where . '
                ORDER BY c.created_at DESC
                LIMIT ? OFFSET ?',
            $params,
            500
        );

        json_response([
            'ok' => true,
            ...$result,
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
