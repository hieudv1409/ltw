<?php
return [
    // Tổng hợp số liệu dashboard, phân bố trạng thái và tối đa sáu lịch hẹn sắp tới.
    'dashboard' => static function (PDO $pdo, array $me): never {
        $where = is_admin() ? '' : ' AND assigned_to=' . (int) $me['id'];
        $stats = [];

        foreach (['customers', 'opportunities', 'appointments'] as $table) {
            $sql = $table === 'customers'
                ? 'SELECT COUNT(*) FROM customers WHERE deleted_at IS NULL'
                : "SELECT COUNT(*) FROM $table WHERE 1=1$where";
            $stats[$table] = (int) $pdo->query($sql)->fetchColumn();
        }

        $opportunityStages = ['in_progress' => 0, 'won' => 0, 'lost' => 0];
        $stageExpression = "CASE WHEN stage IN ('won','lost') THEN stage ELSE 'in_progress' END";
        $stageQuery = $pdo->query(
            "SELECT $stageExpression stage,COUNT(*) total FROM opportunities
            WHERE 1=1$where GROUP BY $stageExpression"
        );
        foreach ($stageQuery->fetchAll() as $row) {
            $opportunityStages[$row['stage']] = (int) $row['total'];
        }

        $appointmentStatuses = ['scheduled' => 0, 'completed' => 0, 'cancelled' => 0];
        $statusExpression = "CASE
            WHEN status='completed' THEN 'completed'
            WHEN status='cancelled' THEN 'cancelled'
            ELSE 'scheduled'
        END";
        $statusQuery = $pdo->query(
            "SELECT $statusExpression status,COUNT(*) total FROM appointments
            WHERE 1=1$where GROUP BY $statusExpression"
        );
        foreach ($statusQuery->fetchAll() as $row) {
            $appointmentStatuses[$row['status']] = (int) $row['total'];
        }

        $stmt = $pdo->prepare(
            "SELECT a.*,c.name customer_name,u.name staff_name
            FROM appointments a
            JOIN customers c ON c.id=a.customer_id
            LEFT JOIN users u ON u.id=a.assigned_to
            WHERE a.starts_at>=NOW() AND a.status<>'cancelled'"
            . (is_admin() ? '' : ' AND a.assigned_to=?')
            . ' ORDER BY a.starts_at LIMIT 6'
        );
        $stmt->execute(is_admin() ? [] : [$me['id']]);

        json_response([
            'ok' => true,
            'stats' => $stats,
            'charts' => [
                'opportunities' => $opportunityStages,
                'appointments' => $appointmentStatuses,
            ],
            'appointments' => $stmt->fetchAll(),
        ]);
    },
];
