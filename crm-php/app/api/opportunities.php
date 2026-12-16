<?php
return [
    // Lọc cơ hội theo quyền, tìm kiếm, giai đoạn/ưu tiên rồi trả dữ liệu phân trang.
    'opportunities' => static function (PDO $pdo, array $me): never {
        $fields = [
            'customer' => 'c.name',
            'staff' => 'u.name',
            'title' => 'o.title',
        ];
        $field = $_GET['field'] ?? '';
        $column = is_string($field) ? ($fields[$field] ?? null) : null;
        $query = trim(is_string($_GET['q'] ?? null) ? $_GET['q'] : '');
        $conditions = [];
        $params = [];

        if (!is_admin()) {
            $conditions[] = 'o.assigned_to=?';
            $params[] = (int) $me['id'];
        }
        if ($query !== '' && $column !== null) {
            $conditions[] = "$column LIKE ?";
            $params[] = "%$query%";
        }
        $priority = $_GET['priority'] ?? '';
        if (is_string($priority) && in_array($priority, ['low', 'medium', 'high'], true)) {
            $conditions[] = 'o.priority=?';
            $params[] = $priority;
        }
        $stage = $_GET['stage'] ?? '';
        if (is_string($stage) && in_array($stage, ['in_progress', 'won', 'lost'], true)) {
            $conditions[] = "CASE WHEN o.stage IN ('won','lost') THEN o.stage ELSE 'in_progress' END=?";
            $params[] = $stage;
        }

        $from = ' FROM opportunities o
            JOIN customers c ON c.id=o.customer_id
            LEFT JOIN users u ON u.id=o.assigned_to';
        $where = $conditions ? ' WHERE ' . implode(' AND ', $conditions) : '';
        $count = $pdo->prepare('SELECT COUNT(*)' . $from . $where);
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        [$page, $perPage] = pagination_params(300);
        $page = min($page, max(1, (int) ceil($total / $perPage)));
        $offset = ($page - 1) * $perPage;

        $sql = "SELECT o.*,c.name customer_name,u.name staff_name,
                CASE WHEN o.stage IN ('won','lost') THEN o.stage ELSE 'in_progress' END stage"
            . $from . $where . ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
        $stmt = $pdo->prepare($sql);
        foreach ($params as $index => $param) {
            $stmt->bindValue($index + 1, $param);
        }
        $stmt->bindValue(count($params) + 1, $perPage, PDO::PARAM_INT);
        $stmt->bindValue(count($params) + 2, $offset, PDO::PARAM_INT);
        $stmt->execute();
        json_response([
            'ok' => true,
            'data' => $stmt->fetchAll(),
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
        ]);
    },
    // Kiểm tra dữ liệu đầu vào và tạo một cơ hội bán hàng mới.
    'opportunity_save' => static function (PDO $pdo, array $me): never {
        $customer = (int) input('customer_id');
        $assigned = (int) input('assigned_to', (string) $me['id']);

        if (!is_admin()) {
            $assigned = (int) $me['id'];
        }
        if (!$customer || !input('title')) {
            json_response(['ok' => false, 'message' => 'Hãy chọn khách hàng và nhập tiêu đề cơ hội.'], 422);
        }
        $stage = input('stage', 'in_progress');
        if (!in_array($stage, ['in_progress', 'won', 'lost'], true)) {
            json_response(['ok' => false, 'message' => 'Giai đoạn cơ hội không hợp lệ.'], 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO opportunities(customer_id,assigned_to,title,value,stage,priority,expected_close,description,created_at,updated_at)
            VALUES(?,?,?,?,?,?,?,?,NOW(),NOW())'
        );
        $stmt->execute([
            $customer,
            $assigned ?: null,
            input('title'),
            (float) input('value', '0'),
            $stage,
            input('priority', 'medium'),
            input('expected_close') ?: null,
            input('description'),
        ]);
        json_response(['ok' => true, 'message' => 'Đã tạo cơ hội bán hàng.']);
    },
    // Cập nhật giai đoạn cho cơ hội nếu trạng thái hợp lệ và người dùng có quyền.
    'opportunity_stage_update' => static function (PDO $pdo, array $me): never {
        $id = (int) input('id');
        $stage = input('stage');
        if ($id < 1 || !in_array($stage, ['in_progress', 'won', 'lost'], true)) {
            json_response(['ok' => false, 'message' => 'Giai đoạn cơ hội không hợp lệ.'], 422);
        }

        $ownership = is_admin() ? '' : ' AND assigned_to=?';
        $params = [$stage, $id];
        if (!is_admin()) {
            $params[] = (int) $me['id'];
        }
        $stmt = $pdo->prepare(
            'UPDATE opportunities SET stage=?,updated_at=NOW() WHERE id=?' . $ownership
        );
        $stmt->execute($params);

        if ($stmt->rowCount() === 0) {
            $checkParams = [$id];
            if (!is_admin()) {
                $checkParams[] = (int) $me['id'];
            }
            $check = $pdo->prepare(
                'SELECT id FROM opportunities WHERE id=?' . $ownership
            );
            $check->execute($checkParams);
            if (!$check->fetch()) {
                json_response(['ok' => false, 'message' => 'Không tìm thấy cơ hội hoặc bạn không có quyền cập nhật.'], 404);
            }
        }

        json_response(['ok' => true, 'message' => 'Đã cập nhật giai đoạn cơ hội.']);
    },
    // Chỉ admin được thay đổi độ ưu tiên của một cơ hội.
    'opportunity_priority_update' => static function (PDO $pdo, array $me): never {
        if (!is_admin()) {
            json_response(['ok' => false, 'message' => 'Chỉ admin được chỉnh độ ưu tiên cơ hội.'], 403);
        }

        $id = (int) input('id');
        $priority = input('priority');
        if ($id < 1 || !in_array($priority, ['low', 'medium', 'high'], true)) {
            json_response(['ok' => false, 'message' => 'Độ ưu tiên không hợp lệ.'], 422);
        }

        $stmt = $pdo->prepare('UPDATE opportunities SET priority=?,updated_at=NOW() WHERE id=?');
        $stmt->execute([$priority, $id]);
        if ($stmt->rowCount() === 0) {
            $check = $pdo->prepare('SELECT id FROM opportunities WHERE id=?');
            $check->execute([$id]);
            if (!$check->fetch()) {
                json_response(['ok' => false, 'message' => 'Không tìm thấy cơ hội.'], 404);
            }
        }

        json_response(['ok' => true, 'message' => 'Đã cập nhật độ ưu tiên cơ hội.']);
    },
];
