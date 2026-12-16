<?php
// Điểm vào chính: nạp tiện ích chung rồi chọn dashboard hoặc trang đăng nhập theo session.
require __DIR__ . '/app/bootstrap.php';

if (current_user()) {
    require __DIR__ . '/app/controllers/dashboard.php';
} else {
    require __DIR__ . '/app/controllers/login.php';
}
