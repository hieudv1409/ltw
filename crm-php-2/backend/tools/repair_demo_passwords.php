<?php
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit;
}

require dirname(__DIR__) . '/app/bootstrap.php';

$emails = [
    'admin@ketnoi.local',
    'minhanh@ketnoi.local',
    'quocbao@ketnoi.local',
    'thuha@ketnoi.local',
];
$oldHash = '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2uheWG/igi.';
$newHash = password_hash('password', PASSWORD_DEFAULT);

$placeholders = implode(',', array_fill(0, count($emails), '?'));
$stmt = db()->prepare("UPDATE users SET password=? WHERE password=? AND email IN ($placeholders)");
$stmt->execute([$newHash, $oldHash, ...$emails]);

printf("Đã sửa mật khẩu cho %d tài khoản mẫu.\n", $stmt->rowCount());
if ($stmt->rowCount() === 0) {
    echo "Không có tài khoản nào còn dùng hash lỗi cũ; mật khẩu hiện tại không bị thay đổi.\n";
}
