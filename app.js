/**
 * Quản lý & Bản đồ Tư vấn Tuyển sinh VKU
 * - Không sử dụng GPS hay theo dõi vị trí thiết bị cá nhân.
 * - Dữ liệu mẫu chuẩn JSON (mã trường text 3 chữ số "001"..."088", viDo/kinhDo, số liệu 2021-2026).
 * - Tự động lưu nháp lịch trình kéo thả & hậu cần (chỗ ăn / chỗ ở) theo từng maDoan vào localStorage.
 * - Sẵn sàng kết nối Google Sheets qua Google Apps Script (@vku.udn.vn).
 */

(() => {
  'use strict';

  /* ========================================================================
     1. CẤU HÌNH HỆ THỐNG & SẴN SÀNG KẾT NỐI GOOGLE APPS SCRIPT
     ======================================================================== */
  const VKU_CONFIG = {
    APP_VERSION: '1.0.0',
    ALLOWED_DOMAIN: '@vku.udn.vn',
    GAS_ENDPOINT_URL: '', // Dán URL Web App Google Apps Script tại đây khi triển khai thực tế
    STORAGE_PREFIX: 'vku_tuyensinh_draft_v1_',
    META_STORAGE_KEY: 'vku_tuyensinh_ui_state_v1',
    YEARS: ['2021', '2022', '2023', '2024', '2025', '2026'],
    DAY_KEYS: ['1', '2', '3', '4', '5', '6'],
    DAY_META: {
      '1': { label: 'Ngày 1', short: 'N1', isBackup: false, color: '#1B498A' },
      '2': { label: 'Ngày 2', short: 'N2', isBackup: false, color: '#C8102E' },
      '3': { label: 'Ngày 3', short: 'N3', isBackup: false, color: '#0F766E' },
      '4': { label: 'Ngày 4', short: 'N4', isBackup: false, color: '#D97706' },
      '5': { label: 'Ngày 5', short: 'N5', isBackup: false, color: '#0284C7' },
      '6': { label: 'Ngày 6', short: 'N6', isBackup: true,  color: '#4F46E5' },
      pool: { label: 'Chờ xếp', short: 'Chờ', isBackup: false, color: '#64748B' }
    }
  };

  /* ========================================================================
     2. DỮ LIỆU MẪU: 16 ĐOÀN CÔNG TÁC (DN.A -> NA.B & TH.A THANH HÓA)
     ======================================================================== */
  const DELEGATIONS = [
    {
      maDoan: 'DN.A',
      tenDoan: 'Đà Nẵng – Nhóm A',
      tinhChinh: 'TP. Đà Nẵng',
      khuVuc: 'Hải Châu, Thanh Khê, Sơn Trà, Ngũ Hành Sơn',
      defaultLodging: 'Trụ sở VKU (470 Trần Đại Nghĩa, Ngũ Hành Sơn) — Xuất phát trong ngày',
      defaultDining: 'Cơm niêu Nhà Đỏ / Khu vực trung tâm Hải Châu'
    },
    {
      maDoan: 'DN.B',
      tenDoan: 'Đà Nẵng – Nhóm B',
      tinhChinh: 'TP. Đà Nẵng',
      khuVuc: 'Liên Chiểu, Cẩm Lệ, Hòa Vang',
      defaultLodging: 'Xuất phát từ khuôn viên VKU trong ngày',
      defaultDining: 'Khu vực Liên Chiểu & trung tâm hành chính Hòa Vang'
    },
    {
      maDoan: 'QN.A',
      tenDoan: 'Quảng Nam – Nhóm A',
      tinhChinh: 'Quảng Nam',
      khuVuc: 'Điện Bàn, Hội An, Duy Xuyên, Tam Kỳ',
      defaultLodging: 'Khách sạn Bàn Thạch Riverside (TP. Tam Kỳ)',
      defaultDining: 'Cơm gà Bà Luận Tam Kỳ / Nhà hàng dọc QL1A'
    },
    {
      maDoan: 'QN.B',
      tenDoan: 'Quảng Nam – Nhóm B',
      tinhChinh: 'Quảng Nam',
      khuVuc: 'Thăng Bình, Quế Sơn, Núi Thành, Đại Lộc',
      defaultLodging: 'Khách sạn Mường Thanh Grand Quảng Nam (Tam Kỳ)',
      defaultDining: 'Quán ăn trung tâm Hà Lam & thị trấn Núi Thành'
    },
    {
      maDoan: 'QNG.A',
      tenDoan: 'Quảng Ngãi – Nhóm A',
      tinhChinh: 'Quảng Ngãi',
      khuVuc: 'TP. Quảng Ngãi, Sơn Tịnh, Tư Nghĩa',
      defaultLodging: 'Khách sạn Cẩm Thành (01 Phạm Văn Đồng, TP. Quảng Ngãi)',
      defaultDining: 'Nhà hàng Sông Trà — TP. Quảng Ngãi'
    },
    {
      maDoan: 'QNG.B',
      tenDoan: 'Quảng Ngãi – Nhóm B',
      tinhChinh: 'Quảng Ngãi',
      khuVuc: 'Bình Sơn, Mộ Đức, Đức Phổ',
      defaultLodging: 'Khách sạn Hùng Vương (TP. Quảng Ngãi) / Điểm nghỉ Đức Phổ',
      defaultDining: 'Quán cơm trưa Châu Ổ (Bình Sơn) & Sa Huỳnh'
    },
    {
      maDoan: 'BD.A',
      tenDoan: 'Bình Định – Nhóm A',
      tinhChinh: 'Bình Định',
      khuVuc: 'Quy Nhơn, An Nhơn, Tuy Phước, Hoài Nhơn',
      defaultLodging: 'Khách sạn Hải Âu (An Dương Vương, TP. Quy Nhơn)',
      defaultDining: 'Cơm niêu Hội An Quy Nhơn / Quán địa phương TX. An Nhơn'
    },
    {
      maDoan: 'GL.A',
      tenDoan: 'Gia Lai – Kon Tum',
      tinhChinh: 'Gia Lai',
      khuVuc: 'Pleiku, An Khê, Kon Tum',
      defaultLodging: 'Khách sạn Hoàng Anh Gia Lai (TP. Pleiku)',
      defaultDining: 'Nhà hàng Cơm Niêu Pleiku & trung tâm TP. Kon Tum'
    },
    {
      maDoan: 'DL.A',
      tenDoan: 'Đắk Lắk – Tây Nguyên',
      tinhChinh: 'Đắk Lắk',
      khuVuc: 'Buôn Ma Thuột, Buôn Hồ, Cư M\'gar, Krông Pắc',
      defaultLodging: 'Khách sạn Sài Gòn Ban Mê (01-03 Phan Chu Trinh, BMT)',
      defaultDining: 'Cơm niêu Buôn Ma Thuột — Đường Lê Thánh Tông'
    },
    {
      maDoan: 'HUE.A',
      tenDoan: 'TP. Huế – Nhóm A',
      tinhChinh: 'TP. Huế',
      khuVuc: 'Thuận Hóa, Phú Xuân, Hương Thủy, Hương Trà, Phú Vang',
      defaultLodging: 'Khách sạn Century Riverside / Đường Lê Lợi, TP. Huế',
      defaultDining: 'Cơm niêu Không Gian Xưa — TP. Huế'
    },
    {
      maDoan: 'QT.A',
      tenDoan: 'Quảng Trị – Nhóm A',
      tinhChinh: 'Quảng Trị',
      khuVuc: 'Đông Hà, TX. Quảng Trị, Triệu Phong, Vĩnh Linh',
      defaultLodging: 'Khách sạn Sài Gòn Đông Hà (01 Bùi Thị Xuân, Đông Hà)',
      defaultDining: 'Nhà hàng Tân Châu — TP. Đông Hà'
    },
    {
      maDoan: 'QB.A',
      tenDoan: 'Quảng Bình – Nhóm A',
      tinhChinh: 'Quảng Bình',
      khuVuc: 'Đồng Hới, Ba Đồn, Bố Trạch, Lệ Thủy',
      defaultLodging: 'Khách sạn Mường Thanh Holiday Quảng Bình (Đồng Hới)',
      defaultDining: 'Nhà hàng Lá Cọ — TP. Đồng Hới'
    },
    {
      maDoan: 'HT.A',
      tenDoan: 'Hà Tĩnh – Nhóm A',
      tinhChinh: 'Hà Tĩnh',
      khuVuc: 'TP. Hà Tĩnh, Cẩm Xuyên, Kỳ Anh, Hồng Lĩnh',
      defaultLodging: 'Khách sạn BMC Plaza (06 Phan Đình Phùng, TP. Hà Tĩnh)',
      defaultDining: 'Nhà hàng Cơm Quê — TP. Hà Tĩnh & TX. Kỳ Anh'
    },
    {
      maDoan: 'NA.A',
      tenDoan: 'Nghệ An – Nhóm A',
      tinhChinh: 'Nghệ An',
      khuVuc: 'TP. Vinh, Cửa Lò, Nghi Lộc, Diễn Châu',
      defaultLodging: 'Khách sạn Sài Gòn Kim Liên (25 Quang Trung, TP. Vinh)',
      defaultDining: 'Cơm niêu Xứ Nghệ — Đại lộ Lê Nin, TP. Vinh'
    },
    {
      maDoan: 'NA.B',
      tenDoan: 'Nghệ An – Nhóm B',
      tinhChinh: 'Nghệ An',
      khuVuc: 'Quỳnh Lưu, Yên Thành, Đô Lương, TX. Thái Hòa',
      defaultLodging: 'Khách sạn Mường Thanh Diễn Lâm / Trung tâm Cầu Giát',
      defaultDining: 'Quán cơm trưa Cầu Giát (Quỳnh Lưu) & Đô Lương'
    },
    {
      maDoan: 'TH.A',
      tenDoan: 'Thanh Hóa – Nhóm A',
      tinhChinh: 'Thanh Hóa',
      khuVuc: 'TP. Thanh Hóa, Sầm Sơn, Bỉm Sơn, Hoằng Hóa, Quảng Xương',
      defaultLodging: 'Khách sạn Mường Thanh Grand Thanh Hóa (KĐT Nam TP)',
      defaultDining: 'Nhà hàng Dạ Lan — Đường Phan Chu Trinh, TP. Thanh Hóa'
    }
  ];

  /* ========================================================================
     3. DỮ LIỆU MẪU: 88 TRƯỜNG THPT (MÃ TRƯỜNG TEXT 3 SỐ "001" -> "088")
     ======================================================================== */
  const SCHOOLS = [
    // --- DN.A (TP. Đà Nẵng - Nhóm A) ---
    { maTruong: '001', tenTruong: 'THPT Phan Châu Trinh', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Hải Châu', viDo: 16.0715, kinhDo: 108.2199, defaultDay: '1', nhapHoc: { '2021': 42, '2022': 48, '2023': 55, '2024': 61, '2025': 68, '2026': 76 } },
    { maTruong: '002', tenTruong: 'THPT Chuyên Lê Quý Đôn', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Sơn Trà', viDo: 16.0793, kinhDo: 108.2348, defaultDay: '1', nhapHoc: { '2021': 24, '2022': 27, '2023': 31, '2024': 35, '2025': 39, '2026': 44 } },
    { maTruong: '003', tenTruong: 'THPT Trần Phú', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Hải Châu', viDo: 16.0749, kinhDo: 108.2227, defaultDay: '1', nhapHoc: { '2021': 31, '2022': 36, '2023': 40, '2024': 45, '2025': 49, '2026': 54 } },
    { maTruong: '004', tenTruong: 'THPT Hoàng Hoa Thám', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Sơn Trà', viDo: 16.0688, kinhDo: 108.2389, defaultDay: '2', nhapHoc: { '2021': 29, '2022': 33, '2023': 38, '2024': 42, '2025': 46, '2026': 52 } },
    { maTruong: '005', tenTruong: 'THPT Ngũ Hành Sơn', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Ngũ Hành Sơn', viDo: 16.0086, kinhDo: 108.2572, defaultDay: '2', nhapHoc: { '2021': 35, '2022': 41, '2023': 46, '2024': 52, '2025': 58, '2026': 65 } },
    { maTruong: '006', tenTruong: 'THPT Thái Phiên', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Thanh Khê', viDo: 16.0669, kinhDo: 108.1879, defaultDay: 'pool', nhapHoc: { '2021': 34, '2022': 38, '2023': 43, '2024': 47, '2025': 51, '2026': 57 } },
    { maTruong: '007', tenTruong: 'THPT Thanh Khê', maDoan: 'DN.A', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Thanh Khê', viDo: 16.0631, kinhDo: 108.1764, defaultDay: 'pool', nhapHoc: { '2021': 22, '2022': 25, '2023': 29, '2024': 32, '2025': 36, '2026': 41 } },

    // --- DN.B (TP. Đà Nẵng - Nhóm B) ---
    { maTruong: '008', tenTruong: 'THPT Nguyễn Trãi', maDoan: 'DN.B', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Liên Chiểu', viDo: 16.0672, kinhDo: 108.1518, defaultDay: '1', nhapHoc: { '2021': 28, '2022': 32, '2023': 36, '2024': 41, '2025': 45, '2026': 50 } },
    { maTruong: '009', tenTruong: 'THPT Nguyễn Thượng Hiền', maDoan: 'DN.B', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Liên Chiểu', viDo: 16.0774, kinhDo: 108.1462, defaultDay: '1', nhapHoc: { '2021': 20, '2022': 24, '2023': 27, '2024': 30, '2025': 34, '2026': 38 } },
    { maTruong: '010', tenTruong: 'THPT Hòa Vang', maDoan: 'DN.B', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Cẩm Lệ', viDo: 16.0176, kinhDo: 108.2039, defaultDay: '2', nhapHoc: { '2021': 33, '2022': 37, '2023': 42, '2024': 48, '2025': 53, '2026': 59 } },
    { maTruong: '011', tenTruong: 'THPT Cẩm Lệ', maDoan: 'DN.B', tinh: 'TP. Đà Nẵng', diaChi: 'Q. Cẩm Lệ', viDo: 16.0145, kinhDo: 108.1916, defaultDay: '2', nhapHoc: { '2021': 25, '2022': 28, '2023': 32, '2024': 35, '2025': 39, '2026': 44 } },
    { maTruong: '012', tenTruong: 'THPT Phạm Phú Thứ', maDoan: 'DN.B', tinh: 'TP. Đà Nẵng', diaChi: 'H. Hòa Vang', viDo: 16.0389, kinhDo: 108.1322, defaultDay: 'pool', nhapHoc: { '2021': 19, '2022': 22, '2023': 26, '2024': 29, '2025': 33, '2026': 37 } },
    { maTruong: '013', tenTruong: 'THPT Ông Ích Khiêm', maDoan: 'DN.B', tinh: 'TP. Đà Nẵng', diaChi: 'H. Hòa Vang', viDo: 15.9985, kinhDo: 108.1631, defaultDay: 'pool', nhapHoc: { '2021': 21, '2022': 24, '2023': 28, '2024': 31, '2025': 35, '2026': 40 } },

    // --- QN.A (Quảng Nam - Nhóm A) ---
    { maTruong: '014', tenTruong: 'THPT Nguyễn Duy Hiệu', maDoan: 'QN.A', tinh: 'Quảng Nam', diaChi: 'TX. Điện Bàn', viDo: 15.8878, kinhDo: 108.2484, defaultDay: '1', nhapHoc: { '2021': 38, '2022': 44, '2023': 49, '2024': 54, '2025': 61, '2026': 68 } },
    { maTruong: '015', tenTruong: 'THPT Trần Quý Cáp', maDoan: 'QN.A', tinh: 'Quảng Nam', diaChi: 'TP. Hội An', viDo: 15.8806, kinhDo: 108.3292, defaultDay: '1', nhapHoc: { '2021': 32, '2022': 36, '2023': 40, '2024': 44, '2025': 49, '2026': 54 } },
    { maTruong: '016', tenTruong: 'THPT Sào Nam', maDoan: 'QN.A', tinh: 'Quảng Nam', diaChi: 'H. Duy Xuyên', viDo: 15.8262, kinhDo: 108.2504, defaultDay: '2', nhapHoc: { '2021': 29, '2022': 34, '2023': 38, '2024': 43, '2025': 47, '2026': 53 } },
    { maTruong: '017', tenTruong: 'THPT Chuyên Nguyễn Bỉnh Khiêm', maDoan: 'QN.A', tinh: 'Quảng Nam', diaChi: 'TP. Tam Kỳ', viDo: 15.5736, kinhDo: 108.4740, defaultDay: '2', nhapHoc: { '2021': 26, '2022': 30, '2023': 34, '2024': 38, '2025': 42, '2026': 47 } },
    { maTruong: '018', tenTruong: 'THPT Trần Cao Vân', maDoan: 'QN.A', tinh: 'Quảng Nam', diaChi: 'TP. Tam Kỳ', viDo: 15.5682, kinhDo: 108.4812, defaultDay: 'pool', nhapHoc: { '2021': 35, '2022': 39, '2023': 44, '2024': 49, '2025': 55, '2026': 61 } },
    { maTruong: '019', tenTruong: 'THPT Phạm Phú Thứ (Điện Bàn)', maDoan: 'QN.A', tinh: 'Quảng Nam', diaChi: 'TX. Điện Bàn', viDo: 15.8705, kinhDo: 108.2106, defaultDay: 'pool', nhapHoc: { '2021': 27, '2022': 31, '2023': 35, '2024': 39, '2025': 43, '2026': 48 } },

    // --- QN.B (Quảng Nam - Nhóm B) ---
    { maTruong: '020', tenTruong: 'THPT Tiểu La', maDoan: 'QN.B', tinh: 'Quảng Nam', diaChi: 'H. Thăng Bình', viDo: 15.7366, kinhDo: 108.3531, defaultDay: '1', nhapHoc: { '2021': 31, '2022': 36, '2023': 41, '2024': 46, '2025': 51, '2026': 56 } },
    { maTruong: '021', tenTruong: 'THPT Quế Sơn', maDoan: 'QN.B', tinh: 'Quảng Nam', diaChi: 'H. Quế Sơn', viDo: 15.6768, kinhDo: 108.2211, defaultDay: '1', nhapHoc: { '2021': 24, '2022': 28, '2023': 32, '2024': 36, '2025': 40, '2026': 45 } },
    { maTruong: '022', tenTruong: 'THPT Núi Thành', maDoan: 'QN.B', tinh: 'Quảng Nam', diaChi: 'H. Núi Thành', viDo: 15.4258, kinhDo: 108.6472, defaultDay: '2', nhapHoc: { '2021': 28, '2022': 31, '2023': 35, '2024': 40, '2025': 44, '2026': 49 } },
    { maTruong: '023', tenTruong: 'THPT Đại Lộc', maDoan: 'QN.B', tinh: 'Quảng Nam', diaChi: 'H. Đại Lộc', viDo: 15.8842, kinhDo: 108.1173, defaultDay: '2', nhapHoc: { '2021': 30, '2022': 34, '2023': 39, '2024': 43, '2025': 48, '2026': 53 } },
    { maTruong: '024', tenTruong: 'THPT Nguyễn Thái Bình', maDoan: 'QN.B', tinh: 'Quảng Nam', diaChi: 'H. Thăng Bình', viDo: 15.7121, kinhDo: 108.3894, defaultDay: 'pool', nhapHoc: { '2021': 19, '2022': 22, '2023': 25, '2024': 28, '2025': 32, '2026': 36 } },

    // --- QNG.A (Quảng Ngãi - Nhóm A) ---
    { maTruong: '025', tenTruong: 'THPT Chuyên Lê Khiết', maDoan: 'QNG.A', tinh: 'Quảng Ngãi', diaChi: 'TP. Quảng Ngãi', viDo: 15.1206, kinhDo: 108.7985, defaultDay: '1', nhapHoc: { '2021': 25, '2022': 28, '2023': 32, '2024': 36, '2025': 41, '2026': 45 } },
    { maTruong: '026', tenTruong: 'THPT Trần Quốc Tuấn', maDoan: 'QNG.A', tinh: 'Quảng Ngãi', diaChi: 'TP. Quảng Ngãi', viDo: 15.1182, kinhDo: 108.8031, defaultDay: '1', nhapHoc: { '2021': 33, '2022': 38, '2023': 42, '2024': 47, '2025': 52, '2026': 58 } },
    { maTruong: '027', tenTruong: 'THPT Ba Gia', maDoan: 'QNG.A', tinh: 'Quảng Ngãi', diaChi: 'H. Sơn Tịnh', viDo: 15.1631, kinhDo: 108.7745, defaultDay: '2', nhapHoc: { '2021': 22, '2022': 25, '2023': 29, '2024': 33, '2025': 36, '2026': 41 } },
    { maTruong: '028', tenTruong: 'THPT Tư Nghĩa 1', maDoan: 'QNG.A', tinh: 'Quảng Ngãi', diaChi: 'H. Tư Nghĩa', viDo: 15.0836, kinhDo: 108.8224, defaultDay: '2', nhapHoc: { '2021': 26, '2022': 30, '2023': 34, '2024': 38, '2025': 42, '2026': 47 } },
    { maTruong: '029', tenTruong: 'THPT Lê Trung Đình', maDoan: 'QNG.A', tinh: 'Quảng Ngãi', diaChi: 'TP. Quảng Ngãi', viDo: 15.1275, kinhDo: 108.7918, defaultDay: 'pool', nhapHoc: { '2021': 18, '2022': 21, '2023': 24, '2024': 27, '2025': 30, '2026': 34 } },

    // --- QNG.B (Quảng Ngãi - Nhóm B) ---
    { maTruong: '030', tenTruong: 'THPT Bình Sơn', maDoan: 'QNG.B', tinh: 'Quảng Ngãi', diaChi: 'H. Bình Sơn', viDo: 15.3025, kinhDo: 108.7618, defaultDay: '1', nhapHoc: { '2021': 29, '2022': 33, '2023': 37, '2024': 41, '2025': 46, '2026': 51 } },
    { maTruong: '031', tenTruong: 'THPT Trần Kỳ Phong', maDoan: 'QNG.B', tinh: 'Quảng Ngãi', diaChi: 'H. Bình Sơn', viDo: 15.2768, kinhDo: 108.7905, defaultDay: '1', nhapHoc: { '2021': 20, '2022': 23, '2023': 26, '2024': 29, '2025': 33, '2026': 37 } },
    { maTruong: '032', tenTruong: 'THPT Trần Quang Diệu', maDoan: 'QNG.B', tinh: 'Quảng Ngãi', diaChi: 'H. Mộ Đức', viDo: 14.9612, kinhDo: 108.8842, defaultDay: '2', nhapHoc: { '2021': 24, '2022': 27, '2023': 30, '2024': 34, '2025': 38, '2026': 42 } },
    { maTruong: '033', tenTruong: 'THPT Số 1 Đức Phổ', maDoan: 'QNG.B', tinh: 'Quảng Ngãi', diaChi: 'TX. Đức Phổ', viDo: 14.8124, kinhDo: 108.9585, defaultDay: '2', nhapHoc: { '2021': 23, '2022': 26, '2023': 29, '2024': 33, '2025': 37, '2026': 41 } },
    { maTruong: '034', tenTruong: 'THPT Phạm Văn Đồng', maDoan: 'QNG.B', tinh: 'Quảng Ngãi', diaChi: 'H. Mộ Đức', viDo: 14.9942, kinhDo: 108.8671, defaultDay: 'pool', nhapHoc: { '2021': 17, '2022': 19, '2023': 22, '2024': 25, '2025': 28, '2026': 31 } },

    // --- BD.A (Bình Định) ---
    { maTruong: '035', tenTruong: 'THPT Chuyên Lê Quý Đôn (BĐ)', maDoan: 'BD.A', tinh: 'Bình Định', diaChi: 'TP. Quy Nhơn', viDo: 13.7675, kinhDo: 109.2225, defaultDay: '1', nhapHoc: { '2021': 20, '2022': 23, '2023': 26, '2024': 29, '2025': 33, '2026': 37 } },
    { maTruong: '036', tenTruong: 'THPT Quốc Học Quy Nhơn', maDoan: 'BD.A', tinh: 'Bình Định', diaChi: 'TP. Quy Nhơn', viDo: 13.7748, kinhDo: 109.2261, defaultDay: '1', nhapHoc: { '2021': 27, '2022': 31, '2023': 35, '2024': 39, '2025': 44, '2026': 49 } },
    { maTruong: '037', tenTruong: 'THPT Số 1 Tuy Phước', maDoan: 'BD.A', tinh: 'Bình Định', diaChi: 'H. Tuy Phước', viDo: 13.8294, kinhDo: 109.1665, defaultDay: '2', nhapHoc: { '2021': 21, '2022': 24, '2023': 27, '2024': 31, '2025': 35, '2026': 39 } },
    { maTruong: '038', tenTruong: 'THPT Số 1 An Nhơn', maDoan: 'BD.A', tinh: 'Bình Định', diaChi: 'TX. An Nhơn', viDo: 13.8884, kinhDo: 109.1086, defaultDay: '2', nhapHoc: { '2021': 24, '2022': 27, '2023': 31, '2024': 34, '2025': 38, '2026': 43 } },
    { maTruong: '039', tenTruong: 'THPT Tăng Bạt Hổ', maDoan: 'BD.A', tinh: 'Bình Định', diaChi: 'TX. Hoài Nhơn', viDo: 14.4342, kinhDo: 109.0208, defaultDay: 'pool', nhapHoc: { '2021': 26, '2022': 30, '2023': 33, '2024': 37, '2025': 41, '2026': 46 } },

    // --- GL.A (Gia Lai - Kon Tum) ---
    { maTruong: '040', tenTruong: 'THPT Chuyên Hùng Vương', maDoan: 'GL.A', tinh: 'Gia Lai', diaChi: 'TP. Pleiku', viDo: 13.9794, kinhDo: 108.0061, defaultDay: '1', nhapHoc: { '2021': 22, '2022': 25, '2023': 29, '2024': 33, '2025': 37, '2026': 42 } },
    { maTruong: '041', tenTruong: 'THPT Pleiku', maDoan: 'GL.A', tinh: 'Gia Lai', diaChi: 'TP. Pleiku', viDo: 13.9845, kinhDo: 108.0124, defaultDay: '1', nhapHoc: { '2021': 28, '2022': 32, '2023': 36, '2024': 40, '2025': 45, '2026': 51 } },
    { maTruong: '042', tenTruong: 'THPT Quang Trung (An Khê)', maDoan: 'GL.A', tinh: 'Gia Lai', diaChi: 'TX. An Khê', viDo: 13.9522, kinhDo: 108.6562, defaultDay: '2', nhapHoc: { '2021': 19, '2022': 22, '2023': 25, '2024': 28, '2025': 31, '2026': 35 } },
    { maTruong: '043', tenTruong: 'THPT Chuyên Nguyễn Tất Thành', maDoan: 'GL.A', tinh: 'Kon Tum', diaChi: 'TP. Kon Tum', viDo: 14.3545, kinhDo: 108.0076, defaultDay: '3', nhapHoc: { '2021': 18, '2022': 21, '2023': 24, '2024': 27, '2025': 30, '2026': 34 } },
    { maTruong: '044', tenTruong: 'THPT Kon Tum', maDoan: 'GL.A', tinh: 'Kon Tum', diaChi: 'TP. Kon Tum', viDo: 14.3492, kinhDo: 108.0014, defaultDay: '3', nhapHoc: { '2021': 21, '2022': 24, '2023': 27, '2024': 31, '2025': 35, '2026': 39 } },
    { maTruong: '045', tenTruong: 'THPT Phan Bội Châu (Pleiku)', maDoan: 'GL.A', tinh: 'Gia Lai', diaChi: 'TP. Pleiku', viDo: 13.9721, kinhDo: 108.0172, defaultDay: 'pool', nhapHoc: { '2021': 17, '2022': 20, '2023': 23, '2024': 26, '2025': 29, '2026': 33 } },

    // --- DL.A (Đắk Lắk) ---
    { maTruong: '046', tenTruong: 'THPT Chuyên Nguyễn Du', maDoan: 'DL.A', tinh: 'Đắk Lắk', diaChi: 'TP. Buôn Ma Thuột', viDo: 12.6908, kinhDo: 108.0598, defaultDay: '1', nhapHoc: { '2021': 23, '2022': 26, '2023': 30, '2024': 34, '2025': 38, '2026': 43 } },
    { maTruong: '047', tenTruong: 'THPT Buôn Ma Thuột', maDoan: 'DL.A', tinh: 'Đắk Lắk', diaChi: 'TP. Buôn Ma Thuột', viDo: 12.6815, kinhDo: 108.0402, defaultDay: '1', nhapHoc: { '2021': 31, '2022': 35, '2023': 39, '2024': 44, '2025': 49, '2026': 55 } },
    { maTruong: '048', tenTruong: 'THPT Lê Quý Đôn (BMT)', maDoan: 'DL.A', tinh: 'Đắk Lắk', diaChi: 'TP. Buôn Ma Thuột', viDo: 12.6712, kinhDo: 108.0544, defaultDay: '2', nhapHoc: { '2021': 25, '2022': 28, '2023': 32, '2024': 36, '2025': 40, '2026': 45 } },
    { maTruong: '049', tenTruong: 'THPT Buôn Hồ', maDoan: 'DL.A', tinh: 'Đắk Lắk', diaChi: 'TX. Buôn Hồ', viDo: 12.9182, kinhDo: 108.2644, defaultDay: '2', nhapHoc: { '2021': 20, '2022': 23, '2023': 26, '2024': 30, '2025': 33, '2026': 38 } },
    { maTruong: '050', tenTruong: 'THPT Cư M\'gar', maDoan: 'DL.A', tinh: 'Đắk Lắk', diaChi: 'H. Cư M\'gar', viDo: 12.8165, kinhDo: 108.0812, defaultDay: 'pool', nhapHoc: { '2021': 19, '2022': 22, '2023': 25, '2024': 28, '2025': 32, '2026': 36 } },

    // --- HUE.A (TP. Huế) ---
    { maTruong: '051', tenTruong: 'THPT Chuyên Quốc Học Huế', maDoan: 'HUE.A', tinh: 'TP. Huế', diaChi: 'Q. Thuận Hóa', viDo: 16.4619, kinhDo: 107.5844, defaultDay: '1', nhapHoc: { '2021': 24, '2022': 27, '2023': 31, '2024': 35, '2025': 40, '2026': 45 } },
    { maTruong: '052', tenTruong: 'THPT Hai Bà Trưng', maDoan: 'HUE.A', tinh: 'TP. Huế', diaChi: 'Q. Thuận Hóa', viDo: 16.4648, kinhDo: 107.5867, defaultDay: '1', nhapHoc: { '2021': 28, '2022': 32, '2023': 36, '2024': 41, '2025': 46, '2026': 51 } },
    { maTruong: '053', tenTruong: 'THPT Nguyễn Huệ', maDoan: 'HUE.A', tinh: 'TP. Huế', diaChi: 'Q. Thuận Hóa', viDo: 16.4591, kinhDo: 107.5902, defaultDay: '2', nhapHoc: { '2021': 26, '2022': 30, '2023': 34, '2024': 38, '2025': 43, '2026': 48 } },
    { maTruong: '054', tenTruong: 'THPT Hương Thủy', maDoan: 'HUE.A', tinh: 'TP. Huế', diaChi: 'TX. Hương Thủy', viDo: 16.4052, kinhDo: 107.6691, defaultDay: '2', nhapHoc: { '2021': 23, '2022': 26, '2023': 30, '2024': 34, '2025': 38, '2026': 43 } },
    { maTruong: '055', tenTruong: 'THPT Hương Trà', maDoan: 'HUE.A', tinh: 'TP. Huế', diaChi: 'TX. Hương Trà', viDo: 16.5204, kinhDo: 107.4932, defaultDay: 'pool', nhapHoc: { '2021': 19, '2022': 22, '2023': 25, '2024': 28, '2025': 32, '2026': 36 } },
    { maTruong: '056', tenTruong: 'THPT Gia Hội', maDoan: 'HUE.A', tinh: 'TP. Huế', diaChi: 'Q. Phú Xuân', viDo: 16.4762, kinhDo: 107.5908, defaultDay: 'pool', nhapHoc: { '2021': 20, '2022': 23, '2023': 26, '2024': 29, '2025': 33, '2026': 37 } },

    // --- QT.A (Quảng Trị) ---
    { maTruong: '057', tenTruong: 'THPT Chuyên Lê Quý Đôn (QT)', maDoan: 'QT.A', tinh: 'Quảng Trị', diaChi: 'TP. Đông Hà', viDo: 16.8142, kinhDo: 107.1008, defaultDay: '1', nhapHoc: { '2021': 21, '2022': 24, '2023': 28, '2024': 32, '2025': 36, '2026': 41 } },
    { maTruong: '058', tenTruong: 'THPT Đông Hà', maDoan: 'QT.A', tinh: 'Quảng Trị', diaChi: 'TP. Đông Hà', viDo: 16.8091, kinhDo: 107.0954, defaultDay: '1', nhapHoc: { '2021': 27, '2022': 31, '2023': 35, '2024': 39, '2025': 44, '2026': 49 } },
    { maTruong: '059', tenTruong: 'THPT Thị xã Quảng Trị', maDoan: 'QT.A', tinh: 'Quảng Trị', diaChi: 'TX. Quảng Trị', viDo: 16.7468, kinhDo: 107.1856, defaultDay: '2', nhapHoc: { '2021': 25, '2022': 28, '2023': 32, '2024': 36, '2025': 40, '2026': 45 } },
    { maTruong: '060', tenTruong: 'THPT Vĩnh Linh', maDoan: 'QT.A', tinh: 'Quảng Trị', diaChi: 'H. Vĩnh Linh', viDo: 17.0654, kinhDo: 107.0124, defaultDay: '2', nhapHoc: { '2021': 22, '2022': 25, '2023': 28, '2024': 32, '2025': 36, '2026': 40 } },
    { maTruong: '061', tenTruong: 'THPT Hải Lăng', maDoan: 'QT.A', tinh: 'Quảng Trị', diaChi: 'H. Hải Lăng', viDo: 16.6952, kinhDo: 107.2512, defaultDay: 'pool', nhapHoc: { '2021': 20, '2022': 23, '2023': 26, '2024': 29, '2025': 33, '2026': 37 } },

    // --- QB.A (Quảng Bình) ---
    { maTruong: '062', tenTruong: 'THPT Chuyên Võ Nguyên Giáp', maDoan: 'QB.A', tinh: 'Quảng Bình', diaChi: 'TP. Đồng Hới', viDo: 17.4682, kinhDo: 106.6204, defaultDay: '1', nhapHoc: { '2021': 22, '2022': 25, '2023': 29, '2024': 33, '2025': 38, '2026': 43 } },
    { maTruong: '063', tenTruong: 'THPT Đào Duy Từ', maDoan: 'QB.A', tinh: 'Quảng Bình', diaChi: 'TP. Đồng Hới', viDo: 17.4728, kinhDo: 106.6152, defaultDay: '1', nhapHoc: { '2021': 29, '2022': 33, '2023': 37, '2024': 42, '2025': 47, '2026': 53 } },
    { maTruong: '064', tenTruong: 'THPT Lệ Thủy', maDoan: 'QB.A', tinh: 'Quảng Bình', diaChi: 'H. Lệ Thủy', viDo: 17.2248, kinhDo: 106.7931, defaultDay: '2', nhapHoc: { '2021': 26, '2022': 30, '2023': 34, '2024': 38, '2025': 43, '2026': 48 } },
    { maTruong: '065', tenTruong: 'THPT Lương Thế Vinh (Ba Đồn)', maDoan: 'QB.A', tinh: 'Quảng Bình', diaChi: 'TX. Ba Đồn', viDo: 17.7524, kinhDo: 106.4182, defaultDay: '2', nhapHoc: { '2021': 23, '2022': 26, '2023': 30, '2024': 34, '2025': 38, '2026': 43 } },
    { maTruong: '066', tenTruong: 'THPT Số 1 Bố Trạch', maDoan: 'QB.A', tinh: 'Quảng Bình', diaChi: 'H. Bố Trạch', viDo: 17.5721, kinhDo: 106.5446, defaultDay: 'pool', nhapHoc: { '2021': 20, '2022': 23, '2023': 26, '2024': 30, '2025': 34, '2026': 38 } },

    // --- HT.A (Hà Tĩnh) ---
    { maTruong: '067', tenTruong: 'THPT Chuyên Hà Tĩnh', maDoan: 'HT.A', tinh: 'Hà Tĩnh', diaChi: 'TP. Hà Tĩnh', viDo: 18.3428, kinhDo: 105.9012, defaultDay: '1', nhapHoc: { '2021': 21, '2022': 24, '2023': 28, '2024': 32, '2025': 36, '2026': 41 } },
    { maTruong: '068', tenTruong: 'THPT Phan Đình Phùng', maDoan: 'HT.A', tinh: 'Hà Tĩnh', diaChi: 'TP. Hà Tĩnh', viDo: 18.3482, kinhDo: 105.8954, defaultDay: '1', nhapHoc: { '2021': 28, '2022': 32, '2023': 36, '2024': 41, '2025': 46, '2026': 52 } },
    { maTruong: '069', tenTruong: 'THPT Cẩm Bình', maDoan: 'HT.A', tinh: 'Hà Tĩnh', diaChi: 'H. Cẩm Xuyên', viDo: 18.2735, kinhDo: 105.9841, defaultDay: '2', nhapHoc: { '2021': 22, '2022': 25, '2023': 29, '2024': 33, '2025': 37, '2026': 42 } },
    { maTruong: '070', tenTruong: 'THPT Kỳ Anh', maDoan: 'HT.A', tinh: 'Hà Tĩnh', diaChi: 'TX. Kỳ Anh', viDo: 18.0748, kinhDo: 106.2921, defaultDay: '2', nhapHoc: { '2021': 24, '2022': 27, '2023': 31, '2024': 35, '2025': 39, '2026': 44 } },
    { maTruong: '071', tenTruong: 'THPT Hồng Lĩnh', maDoan: 'HT.A', tinh: 'Hà Tĩnh', diaChi: 'TX. Hồng Lĩnh', viDo: 18.5324, kinhDo: 105.7062, defaultDay: 'pool', nhapHoc: { '2021': 19, '2022': 22, '2023': 25, '2024': 29, '2025': 33, '2026': 37 } },

    // --- NA.A (Nghệ An - Nhóm A) ---
    { maTruong: '072', tenTruong: 'THPT Chuyên Phan Bội Châu', maDoan: 'NA.A', tinh: 'Nghệ An', diaChi: 'TP. Vinh', viDo: 18.6789, kinhDo: 105.6814, defaultDay: '1', nhapHoc: { '2021': 20, '2022': 23, '2023': 27, '2024': 31, '2025': 35, '2026': 40 } },
    { maTruong: '073', tenTruong: 'THPT Huỳnh Thúc Kháng', maDoan: 'NA.A', tinh: 'Nghệ An', diaChi: 'TP. Vinh', viDo: 18.6722, kinhDo: 105.6768, defaultDay: '1', nhapHoc: { '2021': 27, '2022': 31, '2023': 35, '2024': 40, '2025': 45, '2026': 51 } },
    { maTruong: '074', tenTruong: 'THPT Cửa Lò', maDoan: 'NA.A', tinh: 'Nghệ An', diaChi: 'TX. Cửa Lò', viDo: 18.8045, kinhDo: 105.7168, defaultDay: '2', nhapHoc: { '2021': 18, '2022': 21, '2023': 24, '2024': 28, '2025': 31, '2026': 35 } },
    { maTruong: '075', tenTruong: 'THPT Diễn Châu 3', maDoan: 'NA.A', tinh: 'Nghệ An', diaChi: 'H. Diễn Châu', viDo: 18.9756, kinhDo: 105.5982, defaultDay: '2', nhapHoc: { '2021': 25, '2022': 29, '2023': 33, '2024': 37, '2025': 42, '2026': 47 } },
    { maTruong: '076', tenTruong: 'THPT Nguyễn Duy Trinh', maDoan: 'NA.A', tinh: 'Nghệ An', diaChi: 'H. Nghi Lộc', viDo: 18.7862, kinhDo: 105.6478, defaultDay: 'pool', nhapHoc: { '2021': 21, '2022': 24, '2023': 27, '2024': 31, '2025': 35, '2026': 39 } },

    // --- NA.B (Nghệ An - Nhóm B) ---
    { maTruong: '077', tenTruong: 'THPT Quỳnh Lưu 1', maDoan: 'NA.B', tinh: 'Nghệ An', diaChi: 'H. Quỳnh Lưu', viDo: 19.1462, kinhDo: 105.6361, defaultDay: '1', nhapHoc: { '2021': 24, '2022': 27, '2023': 31, '2024': 35, '2025': 39, '2026': 44 } },
    { maTruong: '078', tenTruong: 'THPT Phan Đăng Lưu', maDoan: 'NA.B', tinh: 'Nghệ An', diaChi: 'H. Yên Thành', viDo: 18.9985, kinhDo: 105.4582, defaultDay: '1', nhapHoc: { '2021': 22, '2022': 25, '2023': 29, '2024': 33, '2025': 37, '2026': 42 } },
    { maTruong: '079', tenTruong: 'THPT Đô Lương 1', maDoan: 'NA.B', tinh: 'Nghệ An', diaChi: 'H. Đô Lương', viDo: 18.8965, kinhDo: 105.3014, defaultDay: '2', nhapHoc: { '2021': 23, '2022': 26, '2023': 30, '2024': 34, '2025': 38, '2026': 43 } },
    { maTruong: '080', tenTruong: 'THPT Thái Hòa', maDoan: 'NA.B', tinh: 'Nghệ An', diaChi: 'TX. Thái Hòa', viDo: 19.3228, kinhDo: 105.4412, defaultDay: '2', nhapHoc: { '2021': 17, '2022': 20, '2023': 23, '2024': 26, '2025': 30, '2026': 34 } },
    { maTruong: '081', tenTruong: 'THPT Quỳnh Lưu 2', maDoan: 'NA.B', tinh: 'Nghệ An', diaChi: 'H. Quỳnh Lưu', viDo: 19.2115, kinhDo: 105.6894, defaultDay: 'pool', nhapHoc: { '2021': 16, '2022': 19, '2023': 22, '2024': 25, '2025': 28, '2026': 32 } },

    // --- TH.A (Thanh Hóa) ---
    { maTruong: '082', tenTruong: 'THPT Chuyên Lam Sơn', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'TP. Thanh Hóa', viDo: 19.8076, kinhDo: 105.7764, defaultDay: '1', nhapHoc: { '2021': 18, '2022': 21, '2023': 25, '2024': 29, '2025': 34, '2026': 39 } },
    { maTruong: '083', tenTruong: 'THPT Đào Duy Từ (Thanh Hóa)', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'TP. Thanh Hóa', viDo: 19.8112, kinhDo: 105.7819, defaultDay: '1', nhapHoc: { '2021': 22, '2022': 26, '2023': 30, '2024': 35, '2025': 40, '2026': 46 } },
    { maTruong: '084', tenTruong: 'THPT Sầm Sơn', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'TP. Sầm Sơn', viDo: 19.7426, kinhDo: 105.9015, defaultDay: '2', nhapHoc: { '2021': 16, '2022': 19, '2023': 22, '2024': 26, '2025': 30, '2026': 35 } },
    { maTruong: '085', tenTruong: 'THPT Hoằng Hóa 2', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'H. Hoằng Hóa', viDo: 19.8584, kinhDo: 105.8621, defaultDay: '2', nhapHoc: { '2021': 19, '2022': 22, '2023': 26, '2024': 30, '2025': 34, '2026': 39 } },
    { maTruong: '086', tenTruong: 'THPT Quảng Xương 1', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'H. Quảng Xương', viDo: 19.7082, kinhDo: 105.7924, defaultDay: '3', nhapHoc: { '2021': 20, '2022': 23, '2023': 27, '2024': 31, '2025': 36, '2026': 41 } },
    { maTruong: '087', tenTruong: 'THPT Bỉm Sơn', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'TX. Bỉm Sơn', viDo: 20.0804, kinhDo: 105.8602, defaultDay: 'pool', nhapHoc: { '2021': 15, '2022': 18, '2023': 21, '2024': 24, '2025': 28, '2026': 33 } },
    { maTruong: '088', tenTruong: 'THPT Hàm Rồng', maDoan: 'TH.A', tinh: 'Thanh Hóa', diaChi: 'TP. Thanh Hóa', viDo: 19.8214, kinhDo: 105.7888, defaultDay: 'pool', nhapHoc: { '2021': 17, '2022': 20, '2023': 24, '2024': 27, '2025': 31, '2026': 36 } }
  ];

  /* ========================================================================
     4. TRẠNG THÁI ỨNG DỤNG & CHỈ MỤC TRA CỨU NHANH
     ======================================================================== */
  const schoolById = new Map(SCHOOLS.map((s) => [String(s.maTruong), s]));
  const delegationById = new Map(DELEGATIONS.map((d) => [d.maDoan, d]));

  const state = {
    currentDoan: 'DN.A',
    currentDraft: null,
    mapDayFilter: 'all', // 'all' | '1'..'6' | 'pool'
    searchQuery: '',
    selectedProvince: 'ALL',
    heatmapYear: 'total',
    dispatchMap: null,
    dispatchLayerGroup: null,
    dispatchMarkerById: new Map(),
    heatmapMap: null,
    heatLayer: null,
    heatMarkersGroup: null,
    enrollmentChart: null,
    sortableInstances: [],
    statsInitialized: false
  };

  /* ========================================================================
     5. TIỆN ÍCH CHUNG (ESCAPE HTML, KHOẢNG CÁCH HAVERSINE, GOOGLE MAPS URL)
     ======================================================================== */
  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatNumber(n) {
    return new Intl.NumberFormat('vi-VN').format(Number(n) || 0);
  }

  function getSchoolTotal(school) {
    return VKU_CONFIG.YEARS.reduce((sum, y) => sum + (Number(school.nhapHoc[y]) || 0), 0);
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function calcRouteDistanceKm(schoolList) {
    if (!schoolList || schoolList.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < schoolList.length - 1; i++) {
      total += haversineKm(
        schoolList[i].viDo,
        schoolList[i].kinhDo,
        schoolList[i + 1].viDo,
        schoolList[i + 1].kinhDo
      );
    }
    // Hệ số đường bộ ước lượng ~1.22x đường chim bay
    return Math.round(total * 1.22);
  }

  /**
   * Tạo URL Google Maps dir/?api=1 nối tọa độ các trường trong ngày (không cần API Key).
   */
  function buildGoogleMapsDayUrl(schoolsInDay) {
    if (!schoolsInDay || schoolsInDay.length === 0) return '';
    if (schoolsInDay.length === 1) {
      const s = schoolsInDay[0];
      return `https://www.google.com/maps/dir/?api=1&destination=${s.viDo},${s.kinhDo}&travelmode=driving`;
    }
    const first = schoolsInDay[0];
    const last = schoolsInDay[schoolsInDay.length - 1];
    const params = [
      'api=1',
      `origin=${first.viDo},${first.kinhDo}`,
      `destination=${last.viDo},${last.kinhDo}`,
      'travelmode=driving'
    ];
    if (schoolsInDay.length > 2) {
      const waypoints = schoolsInDay
        .slice(1, -1)
        .map((s) => `${s.viDo},${s.kinhDo}`)
        .join('|');
      params.push(`waypoints=${encodeURIComponent(waypoints)}`);
    }
    return `https://www.google.com/maps/dir/?${params.join('&')}`;
  }

  function showToast(message) {
    const container = document.getElementById('app-toast-container');
    if (!container || typeof bootstrap === 'undefined') return;

    const el = document.createElement('div');
    el.className = 'toast vku-toast align-items-center';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.setAttribute('aria-atomic', 'true');
    el.innerHTML = `
      <div class="d-flex align-items-center">
        <div class="toast-body py-2 px-3 small fw-semibold">${escapeHtml(message)}</div>
        <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Đóng"></button>
      </div>
    `;
    container.appendChild(el);
    const toast = new bootstrap.Toast(el, { delay: 2400 });
    el.addEventListener('hidden.bs.toast', () => el.remove());
    toast.show();
  }

  /* ========================================================================
     6. LƯU NHÁP TỰ ĐỘNG VÀO LOCALSTORAGE THEO TỪNG maDoan & GAS HELPERS
     ======================================================================== */
  function getSchoolsForDelegation(maDoan) {
    return SCHOOLS.filter((s) => s.maDoan === maDoan);
  }

  function createDefaultDraft(maDoan) {
    const del = delegationById.get(maDoan);
    const delSchools = getSchoolsForDelegation(maDoan);
    const schedule = { pool: [], '1': [], '2': [], '3': [], '4': [], '5': [], '6': [] };

    delSchools.forEach((s) => {
      const bucket = VKU_CONFIG.DAY_KEYS.includes(String(s.defaultDay))
        ? String(s.defaultDay)
        : 'pool';
      schedule[bucket].push(String(s.maTruong));
    });

    return {
      maDoan,
      schedule,
      choO: del ? del.defaultLodging : '',
      choAn: del ? del.defaultDining : '',
      updatedAt: null,
      isCustom: false
    };
  }

  function sanitizeDraft(maDoan, rawDraft) {
    const validIds = new Set(getSchoolsForDelegation(maDoan).map((s) => String(s.maTruong)));
    const seen = new Set();
    const cleanSchedule = { pool: [], '1': [], '2': [], '3': [], '4': [], '5': [], '6': [] };
    const buckets = ['1', '2', '3', '4', '5', '6', 'pool'];

    buckets.forEach((bucket) => {
      const list = rawDraft && rawDraft.schedule && Array.isArray(rawDraft.schedule[bucket])
        ? rawDraft.schedule[bucket]
        : [];
      list.forEach((id) => {
        const strId = String(id).padStart(3, '0');
        if (validIds.has(strId) && !seen.has(strId)) {
          cleanSchedule[bucket].push(strId);
          seen.add(strId);
        }
      });
    });

    // Bổ sung các trường mới (nếu có từ Google Sheets) vào danh sách chờ
    validIds.forEach((id) => {
      if (!seen.has(id)) {
        cleanSchedule.pool.push(id);
      }
    });

    const del = delegationById.get(maDoan);
    return {
      maDoan,
      schedule: cleanSchedule,
      choO: typeof rawDraft?.choO === 'string' ? rawDraft.choO : (del?.defaultLodging || ''),
      choAn: typeof rawDraft?.choAn === 'string' ? rawDraft.choAn : (del?.defaultDining || ''),
      updatedAt: rawDraft?.updatedAt || null,
      isCustom: Boolean(rawDraft?.updatedAt)
    };
  }

  function loadDraft(maDoan) {
    try {
      const raw = localStorage.getItem(VKU_CONFIG.STORAGE_PREFIX + maDoan);
      if (!raw) return createDefaultDraft(maDoan);
      return sanitizeDraft(maDoan, JSON.parse(raw));
    } catch (_err) {
      return createDefaultDraft(maDoan);
    }
  }

  function saveDraft(draft, silent = false) {
    const payload = {
      maDoan: draft.maDoan,
      schedule: draft.schedule,
      choO: draft.choO,
      choAn: draft.choAn,
      updatedAt: new Date().toISOString()
    };
    draft.updatedAt = payload.updatedAt;
    draft.isCustom = true;

    try {
      localStorage.setItem(VKU_CONFIG.STORAGE_PREFIX + draft.maDoan, JSON.stringify(payload));
    } catch (_err) {
      // Bỏ qua nếu trình duyệt chặn bộ nhớ cục bộ (chế độ ẩn danh nghiêm ngặt)
    }

    updateDraftStatusLabel(draft);
    if (!silent) {
      renderGasPreview();
    }
  }

  function clearDraft(maDoan) {
    try {
      localStorage.removeItem(VKU_CONFIG.STORAGE_PREFIX + maDoan);
    } catch (_err) {
      // ignore
    }
  }

  function saveUiMeta() {
    try {
      localStorage.setItem(
        VKU_CONFIG.META_STORAGE_KEY,
        JSON.stringify({
          currentDoan: state.currentDoan,
          selectedProvince: state.selectedProvince
        })
      );
    } catch (_err) {
      // ignore
    }
  }

  function loadUiMeta() {
    try {
      const raw = localStorage.getItem(VKU_CONFIG.META_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed.currentDoan && delegationById.has(parsed.currentDoan)) {
        state.currentDoan = parsed.currentDoan;
      }
      if (typeof parsed.selectedProvince === 'string') {
        state.selectedProvince = parsed.selectedProvince;
      }
    } catch (_err) {
      // ignore
    }
  }

  function updateDraftStatusLabel(draft) {
    const el = document.getElementById('draft-status');
    if (!el) return;
    if (draft.updatedAt) {
      const d = new Date(draft.updatedAt);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      const ss = String(d.getSeconds()).padStart(2, '0');
      el.innerHTML = `<i class="bi bi-cloud-check-fill" aria-hidden="true"></i><span>Đã lưu nháp ${draft.maDoan} lúc ${hh}:${mm}:${ss}</span>`;
    } else {
      el.innerHTML = `<i class="bi bi-cloud-check" aria-hidden="true"></i><span>Đang dùng lộ trình gợi ý (${escapeHtml(draft.maDoan)})</span>`;
    }
  }

  /**
   * Chuẩn hóa gói dữ liệu sẵn sàng đồng bộ với Google Apps Script (@vku.udn.vn).
   */
  function buildGasSyncPayload(draft) {
    const del = delegationById.get(draft.maDoan);
    const daysPayload = {};
    VKU_CONFIG.DAY_KEYS.forEach((dayKey) => {
      const list = (draft.schedule[dayKey] || []).map((id, idx) => {
        const s = schoolById.get(id);
        return {
          thuTu: idx + 1,
          maTruong: String(s.maTruong), // Text 3 chữ số giữ nguyên số 0 đầu
          tenTruong: s.tenTruong,
          viDo: s.viDo,
          kinhDo: s.kinhDo
        };
      });
      const schools = (draft.schedule[dayKey] || []).map((id) => schoolById.get(id)).filter(Boolean);
      daysPayload[`ngay_${dayKey}`] = {
        loai: dayKey === '6' ? 'du_phong' : 'chinh',
        soTruong: list.length,
        quangDuongKm: calcRouteDistanceKm(schools),
        googleMapsUrl: buildGoogleMapsDayUrl(schools),
        danhSachTruong: list
      };
    });

    return {
      domain: VKU_CONFIG.ALLOWED_DOMAIN,
      version: VKU_CONFIG.APP_VERSION,
      maDoan: draft.maDoan,
      tenDoan: del ? del.tenDoan : '',
      choO: draft.choO,
      choAn: draft.choAn,
      truongCho: (draft.schedule.pool || []).map((id) => String(id)),
      lichTrinh: daysPayload,
      updatedAt: draft.updatedAt || new Date().toISOString()
    };
  }

  function renderGasPreview() {
    const codeEl = document.getElementById('gas-json-preview');
    const labelEl = document.getElementById('gas-modal-doan');
    if (!codeEl || !state.currentDraft) return;
    if (labelEl) labelEl.textContent = state.currentDraft.maDoan;
    codeEl.textContent = JSON.stringify(buildGasSyncPayload(state.currentDraft), null, 2);
  }

  /* ========================================================================
     7. TAB 1 — ĐIỀU PHỐI, KÉO THẢ SORTABLEJS & BẢN ĐỒ LEAFLET
     ======================================================================== */
  function populateDelegationSelect() {
    const select = document.getElementById('delegation-select');
    if (!select) return;
    select.innerHTML = DELEGATIONS.map((d) => {
      const count = getSchoolsForDelegation(d.maDoan).length;
      return `<option value="${escapeHtml(d.maDoan)}">${escapeHtml(d.maDoan)} — ${escapeHtml(d.tenDoan)} (${count} trường)</option>`;
    }).join('');
    select.value = state.currentDoan;
  }

  function buildDaysSkeleton() {
    const grid = document.getElementById('days-grid');
    if (!grid) return;

    grid.innerHTML = VKU_CONFIG.DAY_KEYS.map((dayKey) => {
      const meta = VKU_CONFIG.DAY_META[dayKey];
      return `
        <article class="day-card ${meta.isBackup ? 'is-backup-day' : ''}" data-day-card="${dayKey}" style="--day-accent:${meta.color}">
          <div class="day-card-header">
            <div class="day-title-group">
              <span class="day-dot" aria-hidden="true"></span>
              <h3 class="day-heading">${escapeHtml(meta.label)}</h3>
              ${meta.isBackup ? '<span class="backup-tag">Dự phòng</span>' : ''}
            </div>
            <div class="day-meta-badges">
              <span id="day-count-${dayKey}">0 trường</span>
              <span aria-hidden="true">•</span>
              <span id="day-km-${dayKey}">0 km</span>
            </div>
          </div>
          <div class="day-card-body">
            <div
              id="day-list-${dayKey}"
              class="sortable-list day-list"
              data-day="${dayKey}"
              aria-label="Danh sách trường ${escapeHtml(meta.label)}"
            ></div>
          </div>
          <div class="day-card-footer">
            <button
              type="button"
              class="btn btn-day-focus"
              id="btn-focus-day-${dayKey}"
              data-focus-day="${dayKey}"
              title="Phóng bản đồ vào tuyến ${escapeHtml(meta.label)}"
            >
              <i class="bi bi-crosshair" aria-hidden="true"></i>
              <span>Xem tuyến</span>
            </button>
            <a
              href="#"
              target="_blank"
              rel="noopener noreferrer"
              class="btn btn-maps disabled"
              id="btn-maps-day-${dayKey}"
              aria-disabled="true"
              title="Mở chỉ đường Google Maps cho ${escapeHtml(meta.label)}"
            >
              <i class="bi bi-geo-alt-fill" aria-hidden="true"></i>
              <span>Maps</span>
            </a>
          </div>
        </article>
      `;
    }).join('');
  }

  function buildMapDayFilters() {
    const bar = document.getElementById('map-day-filters');
    if (!bar) return;
    const buttons = [
      { key: 'all', label: 'Tất cả' },
      ...VKU_CONFIG.DAY_KEYS.map((k) => ({ key: k, label: VKU_CONFIG.DAY_META[k].short })),
      { key: 'pool', label: 'Chờ' }
    ];

    bar.innerHTML = buttons
      .map((btn) => {
        const dotColor = btn.key === 'all' ? '' : VKU_CONFIG.DAY_META[btn.key].color;
        const dotHtml = dotColor
          ? `<span class="legend-dot" style="--dot-color:${dotColor}" aria-hidden="true"></span>`
          : '';
        return `
          <button
            type="button"
            class="map-filter-btn ${state.mapDayFilter === btn.key ? 'active' : ''}"
            data-map-filter="${btn.key}"
            aria-pressed="${state.mapDayFilter === btn.key ? 'true' : 'false'}"
          >${dotHtml}<span>${escapeHtml(btn.label)}</span></button>
        `;
      })
      .join('');
  }

  function createSchoolCardHtml(school, bucketKey, seqIndex) {
    const meta = VKU_CONFIG.DAY_META[bucketKey] || VKU_CONFIG.DAY_META.pool;
    const total = getSchoolTotal(school);
    const val2026 = school.nhapHoc['2026'] || 0;
    const seqBadge = bucketKey !== 'pool'
      ? `<span class="school-seq-badge" style="--day-accent:${meta.color}" title="Điểm dừng thứ ${seqIndex + 1}">${seqIndex + 1}</span>`
      : '';

    const moveOptions = [
      { value: 'pool', label: 'Chờ' },
      { value: '1', label: 'Ngày 1' },
      { value: '2', label: 'Ngày 2' },
      { value: '3', label: 'Ngày 3' },
      { value: '4', label: 'Ngày 4' },
      { value: '5', label: 'Ngày 5' },
      { value: '6', label: 'Ngày 6 (DP)' }
    ]
      .map(
        (opt) =>
          `<option value="${opt.value}" ${opt.value === bucketKey ? 'selected' : ''}>${opt.label}</option>`
      )
      .join('');

    return `
      <div class="school-item" data-school-id="${escapeHtml(school.maTruong)}">
        <div class="drag-handle" title="Giữ và kéo để sắp xếp ngày" aria-label="Kéo thả trường ${escapeHtml(school.tenTruong)}">
          <i class="bi bi-grip-vertical fs-5" aria-hidden="true"></i>
        </div>
        ${seqBadge}
        <div class="school-info">
          <div class="school-top-line">
            <span class="school-code">${escapeHtml(school.maTruong)}</span>
            <span class="school-name">${escapeHtml(school.tenTruong)}</span>
          </div>
          <div class="school-meta">
            <span><i class="bi bi-geo" aria-hidden="true"></i> ${escapeHtml(school.diaChi)}</span>
            <span>2026: <strong>${formatNumber(val2026)}</strong> SV</span>
            <span class="d-none d-sm-inline">Tổng: ${formatNumber(total)}</span>
          </div>
        </div>
        <div class="school-actions">
          <button
            type="button"
            class="btn-school-locate"
            data-locate-school="${escapeHtml(school.maTruong)}"
            title="Xem vị trí trên bản đồ"
            aria-label="Xem vị trí ${escapeHtml(school.tenTruong)} trên bản đồ"
          >
            <i class="bi bi-pin-map-fill" aria-hidden="true"></i>
          </button>
          <select
            class="form-select quick-move-select"
            data-move-school="${escapeHtml(school.maTruong)}"
            aria-label="Chuyển ngày cho ${escapeHtml(school.tenTruong)}"
            title="Chuyển nhanh sang ngày khác"
          >
            ${moveOptions}
          </select>
        </div>
      </div>
    `;
  }

  function renderBucketList(bucketKey) {
    const elId = bucketKey === 'pool' ? 'pool-list' : `day-list-${bucketKey}`;
    const container = document.getElementById(elId);
    if (!container || !state.currentDraft) return;

    const ids = state.currentDraft.schedule[bucketKey] || [];
    const schools = ids.map((id) => schoolById.get(id)).filter(Boolean);

    if (schools.length === 0) {
      container.classList.add('is-empty');
      container.innerHTML = `<div class="empty-slot-msg">${
        bucketKey === 'pool'
          ? 'Tất cả trường của đoàn đã được phân bổ vào lịch.'
          : 'Kéo trường vào đây hoặc chọn từ nút Chuyển.'
      }</div>`;
    } else {
      container.classList.remove('is-empty');
      container.innerHTML = schools
        .map((school, idx) => createSchoolCardHtml(school, bucketKey, idx))
        .join('');
    }

    if (bucketKey === 'pool') {
      const poolCountEl = document.getElementById('pool-count');
      if (poolCountEl) poolCountEl.textContent = String(schools.length);
      applyPoolSearchFilter();
    } else {
      updateDayCardFooterAndMeta(bucketKey, schools);
    }
  }

  function updateDayCardFooterAndMeta(dayKey, schools) {
    const countEl = document.getElementById(`day-count-${dayKey}`);
    const kmEl = document.getElementById(`day-km-${dayKey}`);
    const mapsBtn = document.getElementById(`btn-maps-day-${dayKey}`);
    const focusBtn = document.getElementById(`btn-focus-day-${dayKey}`);

    const km = calcRouteDistanceKm(schools);
    if (countEl) countEl.textContent = `${schools.length} trường`;
    if (kmEl) kmEl.textContent = `${formatNumber(km)} km`;

    if (focusBtn) {
      focusBtn.disabled = schools.length === 0;
    }

    if (mapsBtn) {
      const url = buildGoogleMapsDayUrl(schools);
      if (url) {
        mapsBtn.href = url;
        mapsBtn.classList.remove('disabled');
        mapsBtn.setAttribute('aria-disabled', 'false');
        mapsBtn.title = `Mở tuyến Google Maps nối ${schools.length} trường (${VKU_CONFIG.DAY_META[dayKey].label})`;
      } else {
        mapsBtn.href = '#';
        mapsBtn.classList.add('disabled');
        mapsBtn.setAttribute('aria-disabled', 'true');
        mapsBtn.title = 'Thêm ít nhất 1 trường để mở chỉ đường Google Maps';
      }
    }
  }

  function updateDelegationSummaryMetrics() {
    if (!state.currentDraft) return;
    const total = getSchoolsForDelegation(state.currentDoan).length;
    const waiting = (state.currentDraft.schedule.pool || []).length;
    const assigned = total - waiting;
    let totalKm = 0;

    VKU_CONFIG.DAY_KEYS.forEach((dayKey) => {
      const schools = (state.currentDraft.schedule[dayKey] || [])
        .map((id) => schoolById.get(id))
        .filter(Boolean);
      totalKm += calcRouteDistanceKm(schools);
    });

    const elTotal = document.getElementById('stat-delegation-total');
    const elAssigned = document.getElementById('stat-delegation-assigned');
    const elWaiting = document.getElementById('stat-delegation-waiting');
    const elKm = document.getElementById('stat-delegation-km');

    if (elTotal) elTotal.textContent = String(total);
    if (elAssigned) elAssigned.textContent = String(assigned);
    if (elWaiting) elWaiting.textContent = String(waiting);
    if (elKm) elKm.textContent = `${formatNumber(totalKm)} km`;
  }

  function applyPoolSearchFilter() {
    const q = state.searchQuery.trim().toLowerCase();
    const poolContainer = document.getElementById('pool-list');
    if (!poolContainer) return;

    poolContainer.querySelectorAll('.school-item').forEach((item) => {
      const id = item.getAttribute('data-school-id');
      const school = schoolById.get(id);
      if (!school || !q) {
        item.classList.remove('is-hidden-by-search');
        return;
      }
      const haystack = `${school.maTruong} ${school.tenTruong} ${school.diaChi}`.toLowerCase();
      item.classList.toggle('is-hidden-by-search', !haystack.includes(q));
    });
  }

  function renderCurrentDelegation(fitMap = true) {
    const del = delegationById.get(state.currentDoan);
    state.currentDraft = loadDraft(state.currentDoan);

    const badgeEl = document.getElementById('logistics-doan-badge');
    const descEl = document.getElementById('delegation-region-desc');
    const mapLabelEl = document.getElementById('map-doan-label');
    const lodgingEl = document.getElementById('input-lodging');
    const diningEl = document.getElementById('input-dining');

    if (badgeEl) badgeEl.textContent = state.currentDoan;
    if (mapLabelEl) mapLabelEl.textContent = state.currentDoan;
    if (descEl && del) descEl.textContent = `${del.tenDoan} — ${del.khuVuc}`;
    if (lodgingEl) lodgingEl.value = state.currentDraft.choO || '';
    if (diningEl) diningEl.value = state.currentDraft.choAn || '';

    renderBucketList('pool');
    VKU_CONFIG.DAY_KEYS.forEach((dayKey) => renderBucketList(dayKey));
    updateDelegationSummaryMetrics();
    updateDraftStatusLabel(state.currentDraft);
    renderDispatchMap(fitMap);
    renderGasPreview();
  }

  function syncScheduleFromDomAndPersist() {
    if (!state.currentDraft) return;
    const buckets = ['pool', ...VKU_CONFIG.DAY_KEYS];

    buckets.forEach((bucketKey) => {
      const elId = bucketKey === 'pool' ? 'pool-list' : `day-list-${bucketKey}`;
      const container = document.getElementById(elId);
      if (!container) return;
      const ids = Array.from(container.querySelectorAll('.school-item'))
        .map((node) => node.getAttribute('data-school-id'))
        .filter((id) => id && schoolById.has(id));
      state.currentDraft.schedule[bucketKey] = ids;
    });

    // Render lại để cập nhật số thứ tự 1,2,3, nút Maps, trạng thái trống và bản đồ
    buckets.forEach((bucketKey) => renderBucketList(bucketKey));
    updateDelegationSummaryMetrics();
    saveDraft(state.currentDraft);
    renderDispatchMap(false);
  }

  function moveSchoolToBucket(schoolId, targetBucket) {
    if (!state.currentDraft) return;
    const buckets = ['pool', ...VKU_CONFIG.DAY_KEYS];
    buckets.forEach((b) => {
      state.currentDraft.schedule[b] = (state.currentDraft.schedule[b] || []).filter(
        (id) => id !== schoolId
      );
    });
    if (!state.currentDraft.schedule[targetBucket]) {
      state.currentDraft.schedule[targetBucket] = [];
    }
    state.currentDraft.schedule[targetBucket].push(schoolId);

    buckets.forEach((b) => renderBucketList(b));
    updateDelegationSummaryMetrics();
    saveDraft(state.currentDraft);
    renderDispatchMap(false);

    const school = schoolById.get(schoolId);
    const meta = VKU_CONFIG.DAY_META[targetBucket];
    if (school && meta) {
      showToast(`Đã chuyển [${school.maTruong}] ${school.tenTruong} → ${meta.label}`);
    }
  }

  function initSortableLists() {
    if (typeof Sortable === 'undefined') return;
    state.sortableInstances.forEach((inst) => inst.destroy());
    state.sortableInstances = [];

    const listIds = ['pool-list', ...VKU_CONFIG.DAY_KEYS.map((k) => `day-list-${k}`)];
    listIds.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      const sortable = new Sortable(el, {
        group: 'vku-schedule',
        handle: '.drag-handle',
        draggable: '.school-item',
        animation: 180,
        ghostClass: 'sortable-ghost',
        chosenClass: 'sortable-chosen',
        dragClass: 'sortable-drag',
        touchStartThreshold: 4,
        fallbackTolerance: 4,
        scroll: true,
        scrollSensitivity: 64,
        scrollSpeed: 12,
        onStart: () => {
          // Ẩn thông báo trống khi bắt đầu kéo để vùng thả thoáng hơn
          document.querySelectorAll('.empty-slot-msg').forEach((m) => {
            m.style.display = 'none';
          });
        },
        onEnd: () => {
          syncScheduleFromDomAndPersist();
        }
      });
      state.sortableInstances.push(sortable);
    });
  }

  /* ---------- Lớp nền Leaflet: CartoDB Positron (chính) + Esri WorldStreetMap (dự phòng khi lỗi tile) ---------- */
  function attachBasemapLayer(map, maxZoom = 19) {
    let switchedToFallback = false;

    const primaryLayer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
      {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom
      }
    );

    const fallbackLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxZoom
      }
    );

    primaryLayer.on('tileerror', () => {
      if (switchedToFallback) return;
      switchedToFallback = true;
      if (map.hasLayer(primaryLayer)) {
        map.removeLayer(primaryLayer);
      }
      fallbackLayer.addTo(map);
      if (typeof fallbackLayer.bringToBack === 'function') {
        fallbackLayer.bringToBack();
      }
    });

    primaryLayer.addTo(map);
    return { primaryLayer, fallbackLayer };
  }

  /* ---------- Tab 1 Leaflet Map ---------- */
  function initDispatchMap() {
    const mapEl = document.getElementById('dispatch-map');
    if (!mapEl || typeof L === 'undefined') return;

    state.dispatchMap = L.map(mapEl, {
      center: [16.0471, 108.2068],
      zoom: 11,
      scrollWheelZoom: true,
      tap: true
    });

    attachBasemapLayer(state.dispatchMap, 19);

    state.dispatchLayerGroup = L.layerGroup().addTo(state.dispatchMap);
  }

  function renderDispatchMap(shouldFitBounds = false) {
    if (!state.dispatchMap || !state.dispatchLayerGroup || !state.currentDraft) return;
    state.dispatchLayerGroup.clearLayers();
    state.dispatchMarkerById.clear();

    const boundsPoints = [];
    const filter = state.mapDayFilter;

    // Vẽ các tuyến ngày 1..6
    VKU_CONFIG.DAY_KEYS.forEach((dayKey) => {
      if (filter !== 'all' && filter !== dayKey) return;
      const meta = VKU_CONFIG.DAY_META[dayKey];
      const ids = state.currentDraft.schedule[dayKey] || [];
      const schools = ids.map((id) => schoolById.get(id)).filter(Boolean);
      const latLngs = schools.map((s) => [s.viDo, s.kinhDo]);

      if (latLngs.length >= 2) {
        L.polyline(latLngs, {
          color: meta.color,
          weight: 4,
          opacity: 0.85,
          dashArray: meta.isBackup ? '8, 8' : null,
          lineJoin: 'round'
        }).addTo(state.dispatchLayerGroup);
      }

      schools.forEach((school, idx) => {
        boundsPoints.push([school.viDo, school.kinhDo]);
        const icon = L.divIcon({
          className: 'vku-marker-wrapper',
          html: `<div class="vku-map-pin" style="--pin-color:${meta.color}">${idx + 1}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          popupAnchor: [0, -16]
        });

        const marker = L.marker([school.viDo, school.kinhDo], { icon }).addTo(state.dispatchLayerGroup);
        marker.bindPopup(buildSchoolPopupHtml(school, `${meta.label} • Điểm #${idx + 1}`));
        state.dispatchMarkerById.set(school.maTruong, marker);
      });
    });

    // Vẽ các trường đang chờ
    if (filter === 'all' || filter === 'pool') {
      const poolColor = VKU_CONFIG.DAY_META.pool.color;
      const poolSchools = (state.currentDraft.schedule.pool || [])
        .map((id) => schoolById.get(id))
        .filter(Boolean);

      poolSchools.forEach((school) => {
        boundsPoints.push([school.viDo, school.kinhDo]);
        const icon = L.divIcon({
          className: 'vku-marker-wrapper',
          html: `<div class="vku-map-pin is-waiting" style="--pin-color:${poolColor}">•</div>`,
          iconSize: [24, 24],
          iconAnchor: [12, 12],
          popupAnchor: [0, -13]
        });

        const marker = L.marker([school.viDo, school.kinhDo], { icon }).addTo(state.dispatchLayerGroup);
        marker.bindPopup(buildSchoolPopupHtml(school, 'Danh sách chờ xếp lịch'));
        state.dispatchMarkerById.set(school.maTruong, marker);
      });
    }

    if (shouldFitBounds && boundsPoints.length > 0) {
      if (boundsPoints.length === 1) {
        state.dispatchMap.setView(boundsPoints[0], 13, { animate: true });
      } else {
        state.dispatchMap.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 13 });
      }
    }
  }

  function buildSchoolPopupHtml(school, statusText) {
    const total = getSchoolTotal(school);
    const singleMapUrl = `https://www.google.com/maps/dir/?api=1&destination=${school.viDo},${school.kinhDo}&travelmode=driving`;
    return `
      <div class="vku-popup">
        <span class="vku-popup-code">Mã ${escapeHtml(school.maTruong)}</span>
        <h4 class="vku-popup-title">${escapeHtml(school.tenTruong)}</h4>
        <div class="vku-popup-meta">
          <div>${escapeHtml(school.diaChi)}, ${escapeHtml(school.tinh)}</div>
          <div><strong>${escapeHtml(statusText)}</strong></div>
          <div>Nhập học 2026: <strong>${formatNumber(school.nhapHoc['2026'])}</strong> SV (Tổng 21–26: ${formatNumber(total)})</div>
        </div>
        <a class="vku-popup-link" href="${singleMapUrl}" target="_blank" rel="noopener noreferrer">
          <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i>
          Mở chỉ đường Google Maps
        </a>
      </div>
    `;
  }

  function focusSchoolOnDispatchMap(schoolId) {
    if (!state.dispatchMap) return;
    if (state.mapDayFilter !== 'all') {
      state.mapDayFilter = 'all';
      buildMapDayFilters();
      renderDispatchMap(false);
    }

    const marker = state.dispatchMarkerById.get(schoolId);
    const school = schoolById.get(schoolId);
    if (!school) return;

    // Trên mobile cuộn mượt đến khung bản đồ
    if (window.innerWidth < 992) {
      const mapSection = document.getElementById('dispatch-map-section');
      if (mapSection) mapSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    setTimeout(() => {
      state.dispatchMap.invalidateSize();
      state.dispatchMap.setView([school.viDo, school.kinhDo], 14, { animate: true });
      if (marker) marker.openPopup();
    }, 180);
  }

  function focusDayOnDispatchMap(dayKey) {
    state.mapDayFilter = dayKey;
    buildMapDayFilters();
    renderDispatchMap(true);

    if (window.innerWidth < 992) {
      const mapSection = document.getElementById('dispatch-map-section');
      if (mapSection) mapSection.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /* ========================================================================
     8. TAB 2 — THỐNG KÊ TỈNH, 4 KPI, BIỂU ĐỒ CỘT CHART.JS & BẢN ĐỒ NHIỆT
     ======================================================================== */
  function computeProvinceStats() {
    const map = new Map();
    SCHOOLS.forEach((s) => {
      if (!map.has(s.tinh)) {
        map.set(s.tinh, {
          tinh: s.tinh,
          schools: [],
          delegations: new Set(),
          yearly: { '2021': 0, '2022': 0, '2023': 0, '2024': 0, '2025': 0, '2026': 0 },
          total: 0
        });
      }
      const entry = map.get(s.tinh);
      entry.schools.push(s);
      entry.delegations.add(s.maDoan);
      VKU_CONFIG.YEARS.forEach((y) => {
        const val = Number(s.nhapHoc[y]) || 0;
        entry.yearly[y] += val;
        entry.total += val;
      });
    });

    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }

  const PROVINCE_STATS = computeProvinceStats();
  const PROVINCE_MAP = new Map(PROVINCE_STATS.map((p, idx) => [p.tinh, { ...p, rank: idx + 1 }]));

  const UNIVERSITY_TOTALS = (() => {
    const yearly = { '2021': 0, '2022': 0, '2023': 0, '2024': 0, '2025': 0, '2026': 0 };
    let total = 0;
    PROVINCE_STATS.forEach((p) => {
      VKU_CONFIG.YEARS.forEach((y) => {
        yearly[y] += p.yearly[y];
        total += p.yearly[y];
      });
    });
    return { yearly, total, schoolCount: SCHOOLS.length, delegationCount: DELEGATIONS.length };
  })();

  function populateProvinceSelect() {
    const select = document.getElementById('province-select');
    if (!select) return;

    const options = [
      `<option value="ALL">Tất cả (Toàn trường VKU — ${PROVINCE_STATS.length} tỉnh/TP)</option>`,
      ...PROVINCE_STATS.map(
        (p) =>
          `<option value="${escapeHtml(p.tinh)}">${escapeHtml(p.tinh)} (${formatNumber(p.total)} SV)</option>`
      )
    ];
    select.innerHTML = options.join('');

    if (state.selectedProvince !== 'ALL' && !PROVINCE_MAP.has(state.selectedProvince)) {
      state.selectedProvince = 'ALL';
    }
    select.value = state.selectedProvince;
  }

  function renderKpis(provinceKey) {
    const isAll = provinceKey === 'ALL';
    const data = isAll ? UNIVERSITY_TOTALS : PROVINCE_MAP.get(provinceKey);
    if (!data) return;

    const val2025 = data.yearly['2025'] || 0;
    const val2026 = data.yearly['2026'] || 0;
    const growthPct = val2025 > 0 ? (((val2026 - val2025) / val2025) * 100).toFixed(1) : '0.0';
    const growthSign = Number(growthPct) >= 0 ? '+' : '';
    const growthClass = Number(growthPct) >= 0 ? 'kpi-growth-up' : 'kpi-growth-down';

    document.getElementById('kpi-total-value').textContent = formatNumber(data.total);
    document.getElementById('kpi-total-sub').textContent = isAll
      ? `Toàn trường VKU (${PROVINCE_STATS.length} tỉnh/TP)`
      : `Khu vực ${provinceKey}`;

    document.getElementById('kpi-2026-value').textContent = formatNumber(val2026);
    document.getElementById('kpi-2026-sub').innerHTML = `<span class="${growthClass}">${growthSign}${growthPct}%</span> so với 2025 (${formatNumber(val2025)} SV)`;

    const schoolCount = isAll ? data.schoolCount : data.schools.length;
    const delCount = isAll ? data.delegationCount : data.delegations.size;
    document.getElementById('kpi-schools-value').textContent = formatNumber(schoolCount);
    document.getElementById('kpi-schools-sub').textContent = `${delCount} đoàn công tác phụ trách`;

    const shareLabelEl = document.getElementById('kpi-share-label');
    const shareValEl = document.getElementById('kpi-share-value');
    const shareSubEl = document.getElementById('kpi-share-sub');

    if (isAll) {
      const topProv = PROVINCE_STATS[0];
      const topShare = ((topProv.total / UNIVERSITY_TOTALS.total) * 100).toFixed(1);
      shareLabelEl.textContent = 'Tỉnh đóng góp cao nhất';
      shareValEl.textContent = topProv.tinh;
      shareSubEl.textContent = `${formatNumber(topProv.total)} SV (${topShare}% toàn trường)`;
    } else {
      const share = ((data.total / UNIVERSITY_TOTALS.total) * 100).toFixed(1);
      shareLabelEl.textContent = 'Tỷ trọng & Xếp hạng';
      shareValEl.textContent = `${share}%`;
      shareSubEl.textContent = `Hạng #${data.rank} / ${PROVINCE_STATS.length} tỉnh, thành phố`;
    }
  }

  function initOrUpdateEnrollmentChart(provinceKey) {
    const isAll = provinceKey === 'ALL';
    const data = isAll ? UNIVERSITY_TOTALS : PROVINCE_MAP.get(provinceKey);
    if (!data) return;

    const values = VKU_CONFIG.YEARS.map((y) => data.yearly[y]);
    const titleEl = document.getElementById('chart-title');
    const subtitleEl = document.getElementById('chart-subtitle');
    const resetBtn = document.getElementById('btn-reset-province');

    if (titleEl) {
      titleEl.textContent = isAll
        ? 'Số lượng nhập học 2021–2026 — Toàn trường VKU'
        : `Số lượng nhập học 2021–2026 — ${provinceKey}`;
    }
    if (subtitleEl) {
      subtitleEl.textContent = isAll
        ? `Tổng cộng ${formatNumber(data.total)} sinh viên trên ${PROVINCE_STATS.length} tỉnh/thành phố`
        : `Số liệu riêng của ${provinceKey} (${data.schools.length} trường THPT • Tổng ${formatNumber(data.total)} SV)`;
    }
    if (resetBtn) {
      resetBtn.classList.toggle('d-none', isAll);
    }

    // Cập nhật dải số liệu 6 năm bên dưới biểu đồ
    const stripEl = document.getElementById('chart-year-strip');
    if (stripEl) {
      stripEl.innerHTML = VKU_CONFIG.YEARS.map((y, idx) => `
        <div class="year-strip-cell ${y === '2026' ? 'is-latest' : ''}">
          <span class="year-strip-label">Năm ${y}</span>
          <span class="year-strip-val">${formatNumber(values[idx])}</span>
        </div>
      `).join('');
    }

    const canvas = document.getElementById('enrollment-chart');
    if (!canvas || typeof Chart === 'undefined') return;

    const barColors = VKU_CONFIG.YEARS.map((y) =>
      y === '2026' ? '#C8102E' : (isAll ? '#1B498A' : '#0F766E')
    );
    const hoverColors = VKU_CONFIG.YEARS.map((y) =>
      y === '2026' ? '#A10C24' : (isAll ? '#0F294D' : '#115E59')
    );

    if (!state.enrollmentChart) {
      state.enrollmentChart = new Chart(canvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: VKU_CONFIG.YEARS,
          datasets: [
            {
              label: isAll ? 'Toàn trường VKU' : provinceKey,
              data: values,
              backgroundColor: barColors,
              hoverBackgroundColor: hoverColors,
              borderRadius: 8,
              borderSkipped: false,
              maxBarThickness: 54
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 420 },
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#0F294D',
              padding: 10,
              cornerRadius: 8,
              titleFont: { family: 'Be Vietnam Pro', size: 13, weight: '700' },
              bodyFont: { family: 'Be Vietnam Pro', size: 13 },
              callbacks: {
                title: (items) => `Năm tuyển sinh ${items[0].label}`,
                label: (ctx) => ` Nhập học: ${formatNumber(ctx.parsed.y)} sinh viên`
              }
            }
          },
          scales: {
            x: {
              grid: { display: false },
              ticks: {
                color: '#334155',
                font: { family: 'Be Vietnam Pro', size: 12, weight: '700' }
              }
            },
            y: {
              beginAtZero: true,
              grid: { color: '#E2E8F0' },
              ticks: {
                color: '#64748B',
                font: { family: 'Be Vietnam Pro', size: 11 },
                callback: (val) => formatNumber(val)
              }
            }
          }
        }
      });
    } else {
      const ds = state.enrollmentChart.data.datasets[0];
      ds.label = isAll ? 'Toàn trường VKU' : provinceKey;
      ds.data = values;
      ds.backgroundColor = barColors;
      ds.hoverBackgroundColor = hoverColors;
      state.enrollmentChart.update();
    }
  }

  function renderProvinceTable(provinceKey) {
    const tbody = document.getElementById('province-table-body');
    const badgeEl = document.getElementById('province-count-badge');
    if (badgeEl) badgeEl.textContent = `${PROVINCE_STATS.length} tỉnh/TP`;
    if (!tbody) return;

    const allRow = `
      <tr class="${provinceKey === 'ALL' ? 'is-active-province' : ''}" data-select-province="ALL">
        <td>
          <button type="button" class="province-link-btn" data-select-province="ALL">
            ${provinceKey === 'ALL' ? '<span class="province-active-dot" aria-hidden="true"></span>' : ''}
            <span>Tất cả (Toàn trường)</span>
          </button>
        </td>
        <td class="text-end">${formatNumber(UNIVERSITY_TOTALS.schoolCount)}</td>
        <td class="text-end d-none d-sm-table-cell">${formatNumber(UNIVERSITY_TOTALS.yearly['2024'])}</td>
        <td class="text-end">${formatNumber(UNIVERSITY_TOTALS.yearly['2025'])}</td>
        <td class="text-end fw-bold">${formatNumber(UNIVERSITY_TOTALS.yearly['2026'])}</td>
        <td class="text-end fw-bold">${formatNumber(UNIVERSITY_TOTALS.total)}</td>
      </tr>
    `;

    const provinceRows = PROVINCE_STATS.map((p) => {
      const isActive = provinceKey === p.tinh;
      return `
        <tr class="${isActive ? 'is-active-province' : ''}" data-select-province="${escapeHtml(p.tinh)}">
          <td>
            <button type="button" class="province-link-btn" data-select-province="${escapeHtml(p.tinh)}">
              ${isActive ? '<span class="province-active-dot" aria-hidden="true"></span>' : ''}
              <span>${escapeHtml(p.tinh)}</span>
            </button>
          </td>
          <td class="text-end">${p.schools.length}</td>
          <td class="text-end d-none d-sm-table-cell">${formatNumber(p.yearly['2024'])}</td>
          <td class="text-end">${formatNumber(p.yearly['2025'])}</td>
          <td class="text-end fw-bold">${formatNumber(p.yearly['2026'])}</td>
          <td class="text-end fw-bold">${formatNumber(p.total)}</td>
        </tr>
      `;
    }).join('');

    tbody.innerHTML = allRow + provinceRows;
  }

  /* ---------- Tab 2 Leaflet Heatmap ---------- */
  function initHeatmapMap() {
    const mapEl = document.getElementById('heatmap-map');
    if (!mapEl || typeof L === 'undefined' || state.heatmapMap) return;

    state.heatmapMap = L.map(mapEl, {
      center: [16.4, 107.6],
      zoom: 6,
      scrollWheelZoom: true,
      tap: true
    });

    attachBasemapLayer(state.heatmapMap, 18);

    state.heatMarkersGroup = L.layerGroup().addTo(state.heatmapMap);
  }

  function getSchoolMetricValue(school, yearKey) {
    if (yearKey === 'total') return getSchoolTotal(school);
    return Number(school.nhapHoc[yearKey]) || 0;
  }

  function renderHeatmap(provinceKey) {
    if (!state.heatmapMap) return;

    if (state.heatLayer) {
      state.heatmapMap.removeLayer(state.heatLayer);
      state.heatLayer = null;
    }
    if (state.heatMarkersGroup) {
      state.heatMarkersGroup.clearLayers();
    }

    const filteredSchools =
      provinceKey === 'ALL'
        ? SCHOOLS
        : SCHOOLS.filter((s) => s.tinh === provinceKey);

    if (filteredSchools.length === 0) return;

    const maxMetric = Math.max(
      1,
      ...filteredSchools.map((s) => getSchoolMetricValue(s, state.heatmapYear))
    );

    const heatPoints = filteredSchools.map((s) => {
      const weight = Math.max(0.25, getSchoolMetricValue(s, state.heatmapYear) / maxMetric);
      return [s.viDo, s.kinhDo, weight];
    });

    if (typeof L.heatLayer === 'function') {
      state.heatLayer = L.heatLayer(heatPoints, {
        radius: provinceKey === 'ALL' ? 28 : 34,
        blur: 22,
        maxZoom: 12,
        minOpacity: 0.45,
        gradient: {
          0.2: '#38BDF8',
          0.5: '#34D399',
          0.75: '#FBBF24',
          1.0: '#DC2626'
        }
      }).addTo(state.heatmapMap);
    }

    // Thêm các điểm tròn tương tác nhỏ để xem thông tin chi tiết trường THPT
    filteredSchools.forEach((s) => {
      const metric = getSchoolMetricValue(s, state.heatmapYear);
      const radius = 5 + (metric / maxMetric) * 7;
      const circle = L.circleMarker([s.viDo, s.kinhDo], {
        radius,
        color: '#0F294D',
        weight: 1.5,
        fillColor: '#C8102E',
        fillOpacity: typeof L.heatLayer === 'function' ? 0.45 : 0.65
      }).addTo(state.heatMarkersGroup);

      const periodLabel = state.heatmapYear === 'total' ? 'Tổng 2021–2026' : `Năm ${state.heatmapYear}`;
      circle.bindPopup(`
        <div class="vku-popup">
          <span class="vku-popup-code">Mã ${escapeHtml(s.maTruong)} • ${escapeHtml(s.maDoan)}</span>
          <h4 class="vku-popup-title">${escapeHtml(s.tenTruong)}</h4>
          <div class="vku-popup-meta">
            <div>${escapeHtml(s.diaChi)}, ${escapeHtml(s.tinh)}</div>
            <div>${periodLabel}: <strong>${formatNumber(metric)} SV</strong></div>
          </div>
        </div>
      `);
    });

    const bounds = filteredSchools.map((s) => [s.viDo, s.kinhDo]);
    if (bounds.length === 1) {
      state.heatmapMap.setView(bounds[0], 11, { animate: true });
    } else {
      state.heatmapMap.fitBounds(bounds, {
        padding: [28, 28],
        maxZoom: provinceKey === 'ALL' ? 7 : 11
      });
    }
  }

  function applyProvinceSelection(provinceKey) {
    state.selectedProvince = provinceKey === 'ALL' || PROVINCE_MAP.has(provinceKey)
      ? provinceKey
      : 'ALL';

    const select = document.getElementById('province-select');
    if (select && select.value !== state.selectedProvince) {
      select.value = state.selectedProvince;
    }

    renderKpis(state.selectedProvince);
    initOrUpdateEnrollmentChart(state.selectedProvince);
    renderProvinceTable(state.selectedProvince);
    renderHeatmap(state.selectedProvince);
    saveUiMeta();
  }

  function ensureStatsTabInitialized() {
    if (!state.statsInitialized) {
      populateProvinceSelect();
      initHeatmapMap();
      state.statsInitialized = true;
    }
    applyProvinceSelection(state.selectedProvince);
    if (state.heatmapMap) {
      setTimeout(() => {
        state.heatmapMap.invalidateSize();
        renderHeatmap(state.selectedProvince);
      }, 120);
    }
  }

  /* ========================================================================
     9. GẮN SỰ KIỆN GIAO DIỆN (DELEGATION, LOGISTICS, SEARCH, TABS, MODAL)
     ======================================================================== */
  function bindEvents() {
    // 1. Đổi đoàn công tác (16 đoàn)
    const delegationSelect = document.getElementById('delegation-select');
    if (delegationSelect) {
      delegationSelect.addEventListener('change', (e) => {
        state.currentDoan = e.target.value;
        state.mapDayFilter = 'all';
        state.searchQuery = '';
        const searchEl = document.getElementById('school-search');
        if (searchEl) searchEl.value = '';
        buildMapDayFilters();
        renderCurrentDelegation(true);
        saveUiMeta();
      });
    }

    // 2. Tự động lưu chỗ ở / chỗ ăn vào localStorage theo maDoan
    let logisticsTimer = null;
    const handleLogisticsInput = () => {
      if (!state.currentDraft) return;
      state.currentDraft.choO = document.getElementById('input-lodging')?.value || '';
      state.currentDraft.choAn = document.getElementById('input-dining')?.value || '';
      clearTimeout(logisticsTimer);
      logisticsTimer = setTimeout(() => {
        saveDraft(state.currentDraft);
      }, 280);
    };

    document.getElementById('input-lodging')?.addEventListener('input', handleLogisticsInput);
    document.getElementById('input-dining')?.addEventListener('input', handleLogisticsInput);

    // 3. Tìm kiếm nhanh trong danh sách trường chờ
    document.getElementById('school-search')?.addEventListener('input', (e) => {
      state.searchQuery = e.target.value || '';
      applyPoolSearchFilter();
    });

    // 4. Sự kiện ủy quyền (click định vị trường, focus ngày, lọc bản đồ, chuyển ngày nhanh)
    document.getElementById('pane-dispatch')?.addEventListener('click', (e) => {
      const locateBtn = e.target.closest('[data-locate-school]');
      if (locateBtn) {
        focusSchoolOnDispatchMap(locateBtn.getAttribute('data-locate-school'));
        return;
      }

      const focusDayBtn = e.target.closest('[data-focus-day]');
      if (focusDayBtn) {
        focusDayOnDispatchMap(focusDayBtn.getAttribute('data-focus-day'));
        return;
      }

      const filterBtn = e.target.closest('[data-map-filter]');
      if (filterBtn) {
        state.mapDayFilter = filterBtn.getAttribute('data-map-filter');
        buildMapDayFilters();
        renderDispatchMap(true);
      }
    });

    document.getElementById('pane-dispatch')?.addEventListener('change', (e) => {
      const moveSelect = e.target.closest('[data-move-school]');
      if (moveSelect) {
        const schoolId = moveSelect.getAttribute('data-move-school');
        const targetBucket = moveSelect.value;
        moveSchoolToBucket(schoolId, targetBucket);
      }
    });

    // 5. Các nút thanh công cụ Tab 1
    document.getElementById('btn-jump-map')?.addEventListener('click', () => {
      const mapSection = document.getElementById('dispatch-map-section');
      if (mapSection) mapSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('btn-fit-dispatch-map')?.addEventListener('click', () => {
      state.mapDayFilter = 'all';
      buildMapDayFilters();
      renderDispatchMap(true);
    });

    document.getElementById('btn-reset-draft')?.addEventListener('click', () => {
      clearDraft(state.currentDoan);
      state.mapDayFilter = 'all';
      buildMapDayFilters();
      renderCurrentDelegation(true);
      showToast(`Đã khôi phục lịch mặc định cho đoàn ${state.currentDoan}`);
    });

    // 6. Modal xuất JSON cho Google Apps Script
    document.getElementById('gas-modal')?.addEventListener('show.bs.modal', () => {
      renderGasPreview();
    });

    document.getElementById('btn-copy-json')?.addEventListener('click', async () => {
      const text = document.getElementById('gas-json-preview')?.textContent || '';
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        showToast(`Đã sao chép JSON đoàn ${state.currentDoan}`);
      } catch (_err) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast(`Đã sao chép JSON đoàn ${state.currentDoan}`);
      }
    });

    // 7. Tab 2: Dropdown chọn tỉnh, kỳ nhiệt, nút reset, và bấm trực tiếp tên tỉnh trong bảng
    document.getElementById('province-select')?.addEventListener('change', (e) => {
      applyProvinceSelection(e.target.value);
    });

    document.getElementById('heatmap-year-select')?.addEventListener('change', (e) => {
      state.heatmapYear = e.target.value || 'total';
      renderHeatmap(state.selectedProvince);
    });

    document.getElementById('btn-reset-province')?.addEventListener('click', () => {
      applyProvinceSelection('ALL');
    });

    document.getElementById('province-table-body')?.addEventListener('click', (e) => {
      const trigger = e.target.closest('[data-select-province]');
      if (!trigger) return;
      const prov = trigger.getAttribute('data-select-province');
      applyProvinceSelection(prov);
    });

    // 8. Chuyển đổi Tab Bootstrap -> đảm bảo Leaflet invalidateSize chuẩn trên mọi màn hình
    document.getElementById('tab-dispatch-btn')?.addEventListener('shown.bs.tab', () => {
      if (state.dispatchMap) {
        setTimeout(() => {
          state.dispatchMap.invalidateSize();
          renderDispatchMap(true);
        }, 100);
      }
    });

    document.getElementById('tab-stats-btn')?.addEventListener('shown.bs.tab', () => {
      ensureStatsTabInitialized();
    });
  }

  /* ========================================================================
     10. KHỞI CHẠY ỨNG DỤNG
     ======================================================================== */
  function initApp() {
    loadUiMeta();
    populateDelegationSelect();
    buildDaysSkeleton();
    buildMapDayFilters();
    initDispatchMap();
    renderCurrentDelegation(true);
    initSortableLists();
    bindEvents();
  }

  // Xuất API gọn cho Console / mở rộng kết nối Google Apps Script sau này
  window.VKUAdmissionsApp = {
    config: VKU_CONFIG,
    delegations: DELEGATIONS,
    schools: SCHOOLS,
    getExportPayload: () => (state.currentDraft ? buildGasSyncPayload(state.currentDraft) : null),
    async syncCurrentToGas() {
      if (!VKU_CONFIG.GAS_ENDPOINT_URL) {
        throw new Error('Chưa cấu hình VKU_CONFIG.GAS_ENDPOINT_URL');
      }
      const res = await fetch(VKU_CONFIG.GAS_ENDPOINT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(buildGasSyncPayload(state.currentDraft))
      });
      return res.json();
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
})();
