-- Tạo/chọn database và xóa bảng cũ để import lại schema từ đầu.
CREATE DATABASE IF NOT EXISTS ketnoi_crm CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE ketnoi_crm;
SET FOREIGN_KEY_CHECKS=0;
DROP TABLE IF EXISTS customer_activities;
DROP TABLE IF EXISTS appointments;
DROP TABLE IF EXISTS opportunities;
DROP TABLE IF EXISTS customers;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS=1;

-- Lưu tài khoản đăng nhập, mật khẩu đã băm và vai trò admin/staff.
CREATE TABLE users (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 email VARCHAR(190) NOT NULL UNIQUE,
 password VARCHAR(255) NOT NULL,
 role ENUM('admin','staff') NOT NULL DEFAULT 'staff',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
-- Lưu hồ sơ khách hàng; deleted_at phục vụ xóa mềm.
CREATE TABLE customers (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(120) NOT NULL,
 company VARCHAR(190) NULL,
 email VARCHAR(190) NULL,
 phone VARCHAR(25) NULL,
 date_of_birth DATE NULL,
 address VARCHAR(255) NULL,
 customer_group VARCHAR(40) NULL,
 source VARCHAR(40) NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NULL,
 deleted_at DATETIME NULL,
 INDEX idx_customers_deleted_name (deleted_at,name),
 INDEX idx_customers_email (email)
) ENGINE=InnoDB;
-- Lưu cơ hội bán hàng, giai đoạn, giá trị và nhân viên phụ trách.
CREATE TABLE opportunities (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 customer_id INT UNSIGNED NOT NULL,
 assigned_to INT UNSIGNED NULL,
 title VARCHAR(190) NOT NULL,
 value DECIMAL(15,2) NOT NULL DEFAULT 0,
 stage ENUM('in_progress','won','lost') NOT NULL DEFAULT 'in_progress',
 priority VARCHAR(20) NOT NULL DEFAULT 'medium',
 expected_close DATE NULL,
 closed_at DATETIME NULL,
 description TEXT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NULL,
 INDEX idx_opp_owner (assigned_to,created_at),
 CONSTRAINT fk_opp_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
 CONSTRAINT fk_opp_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
-- Lưu lịch hẹn, thời gian, trạng thái và người phụ trách.
CREATE TABLE appointments (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 customer_id INT UNSIGNED NOT NULL,
 assigned_to INT UNSIGNED NULL,
 title VARCHAR(190) NOT NULL,
 type VARCHAR(30) NOT NULL DEFAULT 'meeting',
 starts_at DATETIME NOT NULL,
 ends_at DATETIME NOT NULL,
 remind_at DATETIME NULL,
 status VARCHAR(30) NOT NULL DEFAULT 'scheduled',
 notes TEXT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_appointment_owner_date (assigned_to,starts_at),
 CONSTRAINT fk_appt_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
 CONSTRAINT fk_appt_user FOREIGN KEY (assigned_to) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;
-- Lưu nhật ký tương tác và thông báo gắn với khách hàng/người dùng.
CREATE TABLE customer_activities (
 id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 customer_id INT UNSIGNED NOT NULL,
 user_id INT UNSIGNED NULL,
 type VARCHAR(30) NOT NULL,
 content TEXT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_activity_user_date (user_id,created_at),
 CONSTRAINT fk_activity_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
 CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- Mật khẩu mẫu cho cả 4 tài khoản: password
-- Các tài khoản mẫu buộc thay mật khẩu sau khi đăng nhập chưa được bật; hãy đổi ngay sau khi cài.
-- Tạo tài khoản quản trị và nhân viên mẫu để có thể đăng nhập thử hệ thống.
INSERT INTO users(name,email,password,role) VALUES
('Administrator','admin@ketnoi.local','$2y$10$Nkh67EFmE1cSuUXoBp77mOrp2CZxNafuBFhUom2FDEmP3j79Fjk2S','admin'),
('Nguyễn Minh Anh','minhanh@ketnoi.local','$2y$10$Nkh67EFmE1cSuUXoBp77mOrp2CZxNafuBFhUom2FDEmP3j79Fjk2S','staff'),
('Trần Quốc Bảo','quocbao@ketnoi.local','$2y$10$Nkh67EFmE1cSuUXoBp77mOrp2CZxNafuBFhUom2FDEmP3j79Fjk2S','staff'),
('Lê Thu Hà','thuha@ketnoi.local','$2y$10$Nkh67EFmE1cSuUXoBp77mOrp2CZxNafuBFhUom2FDEmP3j79Fjk2S','staff');

-- Thêm hồ sơ khách hàng mẫu dùng để kiểm tra danh bạ và liên kết CRM.
INSERT INTO customers(name,company,email,phone,date_of_birth,address,customer_group,source) VALUES
('Nguyễn Hoàng Nam','Công ty Minh Phát','nam.nguyen@minhphat.vn','0901234567','1988-04-12','Quận 1, TP. Hồ Chí Minh','VIP','Website'),
('Trần Thị Lan','Nội thất An Gia','lan.tran@angia.vn','0912345678','1992-09-25','Quận Hải Châu, Đà Nẵng','Bình thường','Giới thiệu'),
('Lê Quốc Huy','Công ty Sao Việt','huy.le@saoviet.vn','0987654321','1985-01-08','Quận Cầu Giấy, Hà Nội','Bình thường','Hội thảo'),
('Phạm Ngọc Mai','Thời trang Mộc','mai.pham@moc.vn','0934567890','1995-06-17','TP. Thủ Đức, TP. Hồ Chí Minh','Tiềm năng','Facebook'),
('Võ Thanh Tùng','Tùng Phát Logistics','tung.vo@tungphat.vn','0908765432','1982-11-03','Quận Ninh Kiều, Cần Thơ','Bình thường','Gọi điện'),
('Đặng Thu Trang','Trang Beauty','trang.dang@beauty.vn','0971234567','1990-02-14','Quận Thanh Xuân, Hà Nội','Tiềm năng','Website'),
('Bùi Minh Đức','Công ty Đại Dương','duc.bui@daiduong.vn','0963456789','1987-07-29','TP. Vũng Tàu, Bà Rịa - Vũng Tàu','Bình thường','Giới thiệu'),
('Đỗ Khánh Linh','Linh Nguyễn Studio','linh.do@studio.vn','0945678901','1997-12-05','Quận Bình Thạnh, TP. Hồ Chí Minh','Bình thường','Instagram'),
('Ngô Anh Tuấn','Điện máy Tuấn Anh','tuan.ngo@tuananh.vn','0923456789','1984-03-21','TP. Biên Hòa, Đồng Nai','Bình thường','Hội thảo'),
('Hoàng Yến Nhi','Yến Nhi Foods','nhi.hoang@yennhi.vn','0918765432','1993-08-10','Quận Sơn Trà, Đà Nẵng','Bình thường','Facebook');

-- Tạo các cơ hội mẫu, gắn với khách hàng và nhân viên phụ trách.
INSERT INTO opportunities(customer_id,assigned_to,title,value,stage,priority,expected_close,description) VALUES
((SELECT id FROM customers WHERE email='nam.nguyen@minhphat.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Triển khai CRM cho Minh Phát',85000000,'won','high',DATE_SUB(CURDATE(),INTERVAL 3 DAY),'Khách hàng đã hoàn tất triển khai CRM.'),
((SELECT id FROM customers WHERE email='lan.tran@angia.vn'),(SELECT id FROM users WHERE email='quocbao@ketnoi.local'),'Gói quản lý khách hàng An Gia',42000000,'in_progress','medium',DATE_ADD(CURDATE(),INTERVAL 35 DAY),'Đang khảo sát quy trình chăm sóc khách hàng hiện tại.'),
((SELECT id FROM customers WHERE email='huy.le@saoviet.vn'),(SELECT id FROM users WHERE email='thuha@ketnoi.local'),'Gia hạn dịch vụ Sao Việt',60000000,'in_progress','high',DATE_ADD(CURDATE(),INTERVAL 12 DAY),'Đang thương lượng phạm vi hỗ trợ và thời hạn hợp đồng.'),
((SELECT id FROM customers WHERE email='mai.pham@moc.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Tư vấn giải pháp bán hàng đa kênh',28000000,'in_progress','medium',DATE_ADD(CURDATE(),INTERVAL 45 DAY),'Khách hàng quan tâm tích hợp các kênh bán hàng.'),
((SELECT id FROM customers WHERE email='tung.vo@tungphat.vn'),(SELECT id FROM users WHERE email='quocbao@ketnoi.local'),'CRM cho Tùng Phát Logistics',120000000,'in_progress','high',DATE_ADD(CURDATE(),INTERVAL 28 DAY),'Đã thống nhất yêu cầu quản lý khách hàng doanh nghiệp.'),
((SELECT id FROM customers WHERE email='trang.dang@beauty.vn'),(SELECT id FROM users WHERE email='thuha@ketnoi.local'),'Gói CRM cơ bản Trang Beauty',18000000,'won','medium',DATE_SUB(CURDATE(),INTERVAL 5 DAY),'Khách hàng đã xác nhận sử dụng gói cơ bản.'),
((SELECT id FROM customers WHERE email='duc.bui@daiduong.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Tự động hóa chăm sóc khách hàng',50000000,'lost','low',DATE_SUB(CURDATE(),INTERVAL 10 DAY),'Khách hàng tạm hoãn kế hoạch đầu tư.');

-- Thêm cơ hội thành công thứ hai để minh họa phân loại khách hàng VIP.
INSERT INTO opportunities(customer_id,assigned_to,title,value,stage,priority,expected_close,description) VALUES
((SELECT id FROM customers WHERE email='nam.nguyen@minhphat.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Mở rộng CRM cho Minh Phát',32000000,'won','medium',DATE_SUB(CURDATE(),INTERVAL 1 DAY),'Khách hàng đã hoàn tất gói mở rộng CRM.');

-- Tạo lịch hẹn tương lai và một lịch đã hoàn tất để thử dashboard/lịch hẹn.
INSERT INTO appointments(customer_id,assigned_to,title,type,starts_at,ends_at,remind_at,status,notes) VALUES
((SELECT id FROM customers WHERE email='nam.nguyen@minhphat.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Demo CRM cho Minh Phát','meeting',DATE_ADD(NOW(),INTERVAL 1 DAY),DATE_ADD(NOW(),INTERVAL 1 DAY) + INTERVAL 1 HOUR,DATE_ADD(NOW(),INTERVAL 23 HOUR),'scheduled','Trình bày quy trình bán hàng và báo cáo.'),
((SELECT id FROM customers WHERE email='lan.tran@angia.vn'),(SELECT id FROM users WHERE email='quocbao@ketnoi.local'),'Trao đổi nhu cầu An Gia','call',DATE_ADD(NOW(),INTERVAL 2 DAY),DATE_ADD(NOW(),INTERVAL 2 DAY) + INTERVAL 30 MINUTE,DATE_ADD(NOW(),INTERVAL 47 HOUR),'scheduled','Xác nhận số lượng người dùng và ngân sách dự kiến.'),
((SELECT id FROM customers WHERE email='huy.le@saoviet.vn'),(SELECT id FROM users WHERE email='thuha@ketnoi.local'),'Chốt điều khoản gia hạn','meeting',DATE_ADD(NOW(),INTERVAL 3 DAY),DATE_ADD(NOW(),INTERVAL 3 DAY) + INTERVAL 1 HOUR,DATE_ADD(NOW(),INTERVAL 71 HOUR),'scheduled','Thảo luận các điều khoản hợp đồng gia hạn.'),
((SELECT id FROM customers WHERE email='mai.pham@moc.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Tư vấn bán hàng đa kênh','meeting',DATE_ADD(NOW(),INTERVAL 5 DAY),DATE_ADD(NOW(),INTERVAL 5 DAY) + INTERVAL 1 HOUR,DATE_ADD(NOW(),INTERVAL 119 HOUR),'scheduled','Giới thiệu các gói phù hợp với cửa hàng.'),
((SELECT id FROM customers WHERE email='tung.vo@tungphat.vn'),(SELECT id FROM users WHERE email='quocbao@ketnoi.local'),'Khảo sát quy trình logistics','meeting',DATE_ADD(NOW(),INTERVAL 7 DAY),DATE_ADD(NOW(),INTERVAL 7 DAY) + INTERVAL 2 HOUR,DATE_ADD(NOW(),INTERVAL 167 HOUR),'scheduled','Trao đổi với bộ phận kinh doanh và vận hành.'),
((SELECT id FROM customers WHERE email='trang.dang@beauty.vn'),(SELECT id FROM users WHERE email='thuha@ketnoi.local'),'Hướng dẫn sử dụng CRM','meeting',DATE_ADD(NOW(),INTERVAL 4 DAY),DATE_ADD(NOW(),INTERVAL 4 DAY) + INTERVAL 1 HOUR,DATE_ADD(NOW(),INTERVAL 95 HOUR),'scheduled','Hướng dẫn nhập khách hàng và tạo lịch chăm sóc.'),
((SELECT id FROM customers WHERE email='duc.bui@daiduong.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'Gọi hỏi thăm kế hoạch quý sau','call',DATE_SUB(NOW(),INTERVAL 2 DAY),DATE_SUB(NOW(),INTERVAL 2 DAY) + INTERVAL 30 MINUTE,NULL,'completed','Khách hàng đề nghị liên hệ lại vào quý sau.');

-- Thêm các hoạt động và thông báo mẫu hiển thị trong tab Hoạt động.
INSERT INTO customer_activities(customer_id,user_id,type,content,created_at) VALUES
((SELECT id FROM customers WHERE email='nam.nguyen@minhphat.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'call','Đã gọi xác nhận nhu cầu demo CRM và số lượng người dùng.',DATE_SUB(NOW(),INTERVAL 1 DAY)),
((SELECT id FROM customers WHERE email='lan.tran@angia.vn'),(SELECT id FROM users WHERE email='quocbao@ketnoi.local'),'email','Đã gửi tài liệu giới thiệu giải pháp quản lý khách hàng.',DATE_SUB(NOW(),INTERVAL 2 DAY)),
((SELECT id FROM customers WHERE email='huy.le@saoviet.vn'),(SELECT id FROM users WHERE email='thuha@ketnoi.local'),'meeting','Đã thống nhất các hạng mục cần có trong hợp đồng gia hạn.',DATE_SUB(NOW(),INTERVAL 3 DAY)),
((SELECT id FROM customers WHERE email='mai.pham@moc.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'note','Khách hàng ưu tiên kết nối Facebook và sàn thương mại điện tử.',DATE_SUB(NOW(),INTERVAL 4 DAY)),
((SELECT id FROM customers WHERE email='tung.vo@tungphat.vn'),(SELECT id FROM users WHERE email='quocbao@ketnoi.local'),'call','Đã trao đổi sơ bộ về quy trình tiếp nhận khách hàng doanh nghiệp.',DATE_SUB(NOW(),INTERVAL 1 DAY)),
((SELECT id FROM customers WHERE email='trang.dang@beauty.vn'),(SELECT id FROM users WHERE email='thuha@ketnoi.local'),'notification','Lịch hẹn mới: Hướng dẫn sử dụng CRM.',DATE_SUB(NOW(),INTERVAL 2 HOUR)),
((SELECT id FROM customers WHERE email='nam.nguyen@minhphat.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'notification','Lịch hẹn mới: Demo CRM cho Minh Phát.',DATE_SUB(NOW(),INTERVAL 1 HOUR)),
((SELECT id FROM customers WHERE email='duc.bui@daiduong.vn'),(SELECT id FROM users WHERE email='minhanh@ketnoi.local'),'call','Đã ghi nhận khách hàng sẽ xem xét lại kế hoạch vào quý sau.',DATE_SUB(NOW(),INTERVAL 2 DAY));
