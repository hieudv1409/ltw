<?php
return [
    // Tìm kiếm, lọc theo trạng thái/quyền xem và phân trang danh sách lịch hẹn.
    'appointments' => static function (PDO $pdo, array $me): never {
        $fields = [
            'customer' => 'c.name',
            'staff' => 'u.name',
            'starts_at' => 'CAST(a.starts_at AS CHAR)',
        ];
        $field = $_GET['field'] ?? '';
        $column = is_string($field) ? ($fields[$field] ?? null) : null;
        $query = trim(is_string($_GET['q'] ?? null) ? $_GET['q'] : '');
        $conditions = [];
        $params = [];

        if (!is_admin()) {
            $conditions[] = 'a.assigned_to=?';
            $params[] = (int) $me['id'];
        }
        if ($query !== '' && $column !== null) {
            $conditions[] = "$column LIKE ?";
            $params[] = "%$query%";
        }
        $status = $_GET['status'] ?? '';
        if (is_string($status) && in_array($status, ['scheduled', 'confirmed', 'completed', 'cancelled'], true)) {
            $conditions[] = 'a.status=?';
            $params[] = $status;
        }

        $from = ' FROM appointments a
            JOIN customers c ON c.id=a.customer_id
            LEFT JOIN users u ON u.id=a.assigned_to';
        $where = $conditions ? ' WHERE ' . implode(' AND ', $conditions) : '';
        $count = $pdo->prepare('SELECT COUNT(*)' . $from . $where);
        $count->execute($params);
        $total = (int) $count->fetchColumn();
        [$page, $perPage] = pagination_params(300);
        $page = min($page, max(1, (int) ceil($total / $perPage)));
        $offset = ($page - 1) * $perPage;

        $sql = 'SELECT a.*,c.name customer_name,u.name staff_name
            ' . $from . $where . ' ORDER BY a.starts_at DESC LIMIT ? OFFSET ?';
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
    // Kiểm tra dữ liệu, lưu lịch hẹn mới và tạo thông báo nếu giao cho nhân viên khác.
    'appointment_save' => static function (PDO $pdo, array $me): never {
        $customer = (int) input('customer_id');
        $assigned = (int) input('assigned_to', (string) $me['id']);
        $title = input('title');
        $start = input('starts_at');
        $end = input('ends_at');

        if (!$title || !$start || !$end || strtotime($end) <= strtotime($start)) {
            json_response(['ok' => false, 'message' => 'Vui lòng nhập tiêu đề và thời gian hợp lệ.'], 422);
        }
        if (!$customer) {
            json_response(['ok' => false, 'message' => 'Hãy chọn khách hàng.'], 422);
        }
        if (!is_admin()) {
            $assigned = (int) $me['id'];
        }

        $remindAt = input('remind_at');
        $stmt = $pdo->prepare(
            'INSERT INTO appointments(customer_id,assigned_to,title,type,starts_at,ends_at,remind_at,status,notes,created_at)
            VALUES(?,?,?,?,?,?,?,?,?,NOW())'
        );
        $stmt->execute([
            $customer,
            $assigned ?: null,
            $title,
            input('type', 'meeting'),
            date('Y-m-d H:i:s', strtotime($start)),
            date('Y-m-d H:i:s', strtotime($end)),
            $remindAt ? date('Y-m-d H:i:s', strtotime($remindAt)) : null,
            input('status', 'scheduled'),
            input('notes'),
        ]);

        if ($assigned !== (int) $me['id']) {
            $body = 'Lịch hẹn mới: ' . $title . ' · ' . date('d/m/Y H:i', strtotime($start));
            $pdo->prepare(
                "INSERT INTO customer_activities(customer_id,user_id,type,content,created_at)
                VALUES(?,?,'notification',?,NOW())"
            )->execute([$customer, $assigned, $body]);
        }

        $message = 'Đã tạo lịch hẹn'
            . ($assigned !== (int) $me['id']
                ? ' và thông báo cho nhân viên phụ trách.'
                : '.');
        json_response(['ok' => true, 'message' => $message]);
    },
    // Cập nhật trạng thái lịch hẹn sau khi kiểm tra giá trị và quyền sở hữu.
    'appointment_status_update' => static function (PDO $pdo, array $me): never {
        $id = (int) input('id');
        $status = input('status');
        if ($id < 1 || !in_array($status, ['scheduled', 'confirmed', 'completed', 'cancelled'], true)) {
            json_response(['ok' => false, 'message' => 'Trạng thái lịch hẹn không hợp lệ.'], 422);
        }

        $ownership = is_admin() ? '' : ' AND assigned_to=?';
        $params = [$status, $id];
        if (!is_admin()) {
            $params[] = (int) $me['id'];
        }
        $stmt = $pdo->prepare(
            'UPDATE appointments SET status=? WHERE id=?' . $ownership
        );
        $stmt->execute($params);

        if ($stmt->rowCount() === 0) {
            $checkParams = [$id];
            if (!is_admin()) {
                $checkParams[] = (int) $me['id'];
            }
            $check = $pdo->prepare(
                'SELECT id FROM appointments WHERE id=?' . $ownership
            );
            $check->execute($checkParams);
            if (!$check->fetch()) {
                json_response(['ok' => false, 'message' => 'Không tìm thấy lịch hẹn hoặc bạn không có quyền cập nhật.'], 404);
            }
        }

        json_response(['ok' => true, 'message' => 'Đã cập nhật trạng thái lịch hẹn.']);
    },
];
