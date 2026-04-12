# B+ Tree Student Index Visualizer (MSSV + Tên)

Live visualizer: https://nvvinh0.github.io/bplustree_index_visualizer/

## Mô tả

Dự án này là một công cụ trực quan hóa dựa trên trình duyệt cho việc lập chỉ mục bằng cây B+ kết hợp với mô phỏng lưu trữ heap nhỏ.

Nó mô phỏng hai chỉ mục:

1. Cây B+ `MSSV`: `MSSV -> (block, offset)`
2. Cây B+ `Tên`: `normalized_name -> list[(block, offset)]`

Các bản ghi được lưu trữ vật lý trong các khối heap, và các chỉ mục trỏ đến địa chỉ vật lý thay vì suy ra vị trí từ giá trị khóa.

## Mục đích

Ứng dụng được thiết kế như một công cụ giảng dạy/demo để hiểu:


* Các bước insert/search/delete trên cây B+
* Chỉ mục chính và chỉ mục phụ
* Định địa chỉ bộ nhớ heap (`block`, `offset`)
* Tái sử dụng danh sách rảnh sau khi xóa
* Chuẩn hóa tên và hành vi tìm kiếm tiền tố


## Tính năng

* Hai chỉ mục cây B+:

&#x20; * Chỉ mục chính trên `MSSV`
&#x20; * Chỉ mục phụ trên tên đã chuẩn hóa (hỗ trợ tên gốc trùng nhau)

* Trình mô phỏng lưu trữ heap:

&#x20; * `BLOCK_SIZE = 32`
&#x20; * `RECORD_SIZE = 4`
&#x20; * Cấp phát slot với danh sách rảnh (free-list)

* Hình ảnh hóa cây B+ theo từng bước:

&#x20; * Điều hướng bước trước/sau
&#x20; * Bảng mã giả với dòng được đánh dấu
&#x20; * Đánh dấu từng khóa khi so sánh

* Các tab cây:

&#x20; * `Cây MSSV`
&#x20; * `Cây Tên`

* Các tab bảng:

&#x20; * `Tất cả bản ghi`
&#x20; * `Kết quả tìm kiếm`
&#x20; * `Chỉ mục MSSV`

* Bảng chỉ mục tên hiển thị:

&#x20; * khóa đã chuẩn hóa
&#x20; * tên gốc hiển thị
&#x20; * danh sách con trỏ `(block, offset)`

* Tìm kiếm theo tên:

&#x20; * không phân biệt hoa thường
&#x20; * bỏ dấu
&#x20; * khớp tiền tố


## Thư viện

* HTML/CSS/JavaScript
* D3.js (qua CDN)

Không cần công cụ build.

## Hướng dẫn build

Không cần biên dịch.

1. Giữ nguyên cấu trúc thư mục:

&#x20;  * `index.html`
&#x20;  * `css/style.css`
&#x20;  * `js/bplustree.js`
&#x20;  * `js/visual.js`

2. Mở `index.html` trực tiếp bằng trình duyệt hiện đại.

Tùy chọn chạy server local:

```bash
python -m http.server
```
Sau đó mở http://localhost:8000/bplustree_index_visualizer/.

## Kiểm thử

Không có bộ kiểm thử UI tự động chuyên dụng trong thư mục này.

Có thể xác thực cơ bản bằng cách:

* Thêm bản ghi và kiểm tra cả hai bảng chỉ mục cập nhật
* Xóa bản ghi và kiểm tra việc tái sử dụng slot rảnh
* Tìm kiếm theo MSSV và theo tiền tố tên
* Chuyển đổi tab cây và duyệt từng bước thao tác

## Cách dùng

### 1. Thêm bản ghi

Điền:

* MSSV
* Họ và tên
* Giới tính

Chọn Insert trong Thao tác MSSV, sau đó thực thi.

### 2. Tìm kiếm theo MSSV

Chọn Search trong Thao tác MSSV, nhập MSSV, thực thi.

### 3. Tìm kiếm theo tên

Sử dụng ô nhập Tìm theo họ tên.

Ứng dụng chuẩn hóa văn bản (chữ thường, bỏ dấu) và trả về các kết quả khớp tiền tố.

### 4. Xóa bản ghi

Chọn Delete trong Thao tác MSSV và thực thi.

Slot được trả lại danh sách rảnh và có thể tái sử dụng cho các lần thêm sau.

### 5. Xem chỉ mục và ánh xạ lưu trữ

* Tab Chỉ mục MSSV hiển thị MSSV -> (block, offset)
* Bảng chỉ mục tên hiển thị normalized_name -> list[(block, offset)]

Nguyên lý hoạt động

1. Khi thêm bản ghi:

&#x20;  * Cấp phát một slot từ danh sách rảnh, hoặc từ slot chưa cấp phát tiếp theo
&#x20;  * Ghi bản ghi vào khối heap
&#x20;  * Chèn con trỏ vào cả hai cây B+

2. Khi xóa bản ghi:

&#x20;  * Tìm con trỏ từ cây MSSV
&#x20;  * Xóa các mục tương ứng khỏi cả hai cây
&#x20;  * Giải phóng slot trở lại danh sách rảnh

3. Khi tìm kiếm:

&#x20;  * MSSV: tra cứu trực tiếp trong cây chính
&#x20;  * Tên: khớp tiền tố trên các mục chỉ mục tên đã chuẩn hóa

4. Trực quan hóa:

&#x20;  * Các bước thao tác được ghi lại kèm ảnh chụp nhanh và con trỏ dòng mã giả
&#x20;  * Các so sánh khóa được đánh dấu ở mức ô