<?php
return [
    // Cung cấp danh sách tài khoản để điền lựa chọn người phụ trách trong biểu mẫu.
    'staff' => static function (PDO $pdo, array $me): never {
        $rows = $pdo->query('SELECT id,name,role FROM users ORDER BY role,name')->fetchAll();
        json_response(['ok' => true, 'data' => $rows]);
    },
];
