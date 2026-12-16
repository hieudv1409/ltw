<?php
return [
    // Lấy hoạt động mới nhất thuộc về nhân viên đang đăng nhập.
    'activity' => static function (PDO $pdo, array $me): never {
        $stmt = $pdo->prepare(
            'SELECT ca.*,c.name customer_name,u.name user_name
            FROM customer_activities ca
            JOIN customers c ON c.id=ca.customer_id
            LEFT JOIN users u ON u.id=ca.user_id
            WHERE ca.user_id=?
            ORDER BY ca.created_at DESC LIMIT 30'
        );
        $stmt->execute([$me['id']]);
        json_response(['ok' => true, 'data' => $stmt->fetchAll()]);
    },
    // Đếm thông báo của người dùng trong 30 ngày gần nhất để cập nhật badge.
    'notification_count' => static function (PDO $pdo, array $me): never {
        $stmt = $pdo->prepare(
            "SELECT COUNT(*) FROM customer_activities
            WHERE user_id=? AND type='notification'
            AND created_at>=DATE_SUB(NOW(),INTERVAL 30 DAY)"
        );
        $stmt->execute([$me['id']]);
        json_response(['ok' => true, 'count' => (int) $stmt->fetchColumn()]);
    },
];
