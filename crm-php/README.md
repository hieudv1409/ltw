# Kết Nối CRM — PHP thuần + MySQL

CRM chạy trên XAMPP, dùng PHP PDO, MySQL, Bootstrap 5 và AJAX `fetch`.

## Cấu trúc mã nguồn

```text
app/
  api/                    # Xử lý API theo từng chức năng
  controllers/            # Controller cho dashboard, đăng nhập, API, đăng xuất
  bootstrap.php           # Session, cấu hình MySQL và hàm dùng chung
assets/
  css/                    # common.css và CSS riêng cho từng tab
  js/
    app.js                # API phía trình duyệt, điều hướng và tiện ích dùng chung
    tabs/
      dashboard.js
      customers.js
      opportunities.js
      appointments.js
      activities.js
views/
  layouts/                # Khung dashboard và trang đăng nhập
  tabs/                   # HTML và biểu mẫu riêng cho từng tab
app/api/                  # PHP xử lý dữ liệu theo từng tab/chức năng
app/controllers/          # Controller cho các route
tools/                    # Tiện ích quản trị chạy bằng PHP CLI
index.php, login.php, api.php, logout.php
database.sql
```

Các file PHP ở thư mục gốc chỉ giữ URL tương thích với XAMPP và chuyển tiếp đến controller trong `app/`.

## Cài đặt trên XAMPP

1. Chép nguyên thư mục `crm-php` vào `C:\xampp\htdocs\crm-php`.
2. Mở XAMPP Control Panel và bật Apache, MySQL.
3. Vào `http://localhost/phpmyadmin`, chọn **Import**, rồi nhập `database.sql`.
4. Nếu MySQL của bạn dùng thông tin khác, sửa `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASS` trong `app/bootstrap.php`.
5. Mở `http://localhost/crm-php/` để đăng nhập. Sau khi đăng nhập, URL gốc sẽ hiển thị dashboard.

Nếu trang báo sai email/mật khẩu, dùng chính xác email mẫu bên dưới và mật khẩu chữ thường `password`. Nếu trang báo không kết nối được database, kiểm tra MySQL đã bật và database có tên `ketnoi_crm` trong phpMyAdmin. Nếu đổi user/password MySQL, cập nhật các hằng số trong `app/bootstrap.php`.

### Khôi phục tài khoản mẫu

Nếu đã import database trước khi sửa lỗi hash mật khẩu mẫu, mở PowerShell hoặc Command Prompt và chạy `C:\xampp\php\php.exe C:\xampp\htdocs\crm-php\tools\repair_demo_passwords.php`. Công cụ chỉ chạy từ PHP CLI và chỉ cập nhật bốn tài khoản mẫu còn dùng hash lỗi cũ; mật khẩu đã đổi hoặc hash đã được sửa sẽ không bị ghi đè. Sau đó đăng nhập bằng mật khẩu `password`.

## Tài khoản mẫu

Mật khẩu chung: `password`

| Vai trò | Email |
|---|---|
| Admin | `admin@ketnoi.local` |
| Staff | `minhanh@ketnoi.local` |
| Staff | `quocbao@ketnoi.local` |
| Staff | `thuha@ketnoi.local` |

Hãy đổi các tài khoản mẫu và mật khẩu trước khi đưa lên môi trường dùng thật. Tài khoản mẫu chỉ nên dùng ở máy local.

Khi import `database.sql`, ngoài bốn tài khoản trên, hệ thống cũng được tạo sẵn dữ liệu mẫu cho khách hàng, cơ hội bán hàng, lịch hẹn và hoạt động. Các dữ liệu liên quan được liên kết với tài khoản nhân viên và email khách hàng mẫu.

## Chức năng

- Đăng nhập/đăng xuất, phiên đăng nhập và CSRF token.
- Admin và staff xem dashboard; staff chỉ xem lịch hẹn/cơ hội được giao.
- Tìm kiếm, thêm, sửa khách hàng; admin có thể xóa mềm khách hàng.
- Tự động phân loại khách hàng theo số cơ hội thành công: 0 là Bình thường, 1 là Tiềm năng, từ 2 trở lên là VIP.
- Xuất danh sách khách hàng theo bộ lọc ra PDF, xem trước và tải xuống trực tiếp.
- Tạo cơ hội bán hàng và giao cho staff.
- Admin tạo lịch hẹn, giao cho staff; staff nhận thông báo trong mục Hoạt động và badge cập nhật bằng AJAX định kỳ.
- CRUD và truy vấn dùng PDO prepared statements; mật khẩu được kiểm tra bằng `password_verify`.

Bootstrap và Bootstrap Icons được tải từ CDN nên máy cần có kết nối Internet để tải giao diện thư viện.
