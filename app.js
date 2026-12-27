/* Giao diện web nội bộ Đại Hãn. Phân quyền thật nằm ở Apps Script, ở đây chỉ hiển thị. */
(function () {
  'use strict';

  var CH = window.CAU_HINH;
  var token = sessionStorage.getItem('token') || '';
  var toi = null;
  var lanVe = 0; // bỏ kết quả của màn hình cũ khi người dùng đã chuyển màn hình

  var NHAN = {
    quan_tri: 'Quản trị', giam_doc: 'Giám đốc', ke_toan: 'Kế toán', nhan_vien: 'Nhân viên',
    hoat_dong: 'Hoạt động', khoa: 'Khóa',
    dang_thuc_hien: 'Đang thực hiện', tam_dung: 'Tạm dừng', hoan_thanh: 'Hoàn thành',
    khong: 'Không', xem: 'Xem', sua: 'Sửa', xem_phat_hanh: 'Xem bản phát hành'
  };

  function $(id) { return document.getElementById(id); }

  /** Tạo phần tử; nội dung luôn là text nên không chèn được mã HTML. */
  function el(tag, thuocTinh, con) {
    var e = document.createElement(tag);
    Object.keys(thuocTinh || {}).forEach(function (k) {
      if (k.indexOf('on') === 0) e.addEventListener(k.slice(2), thuocTinh[k]);
      else e[k] = thuocTinh[k];
    });
    [].concat(con === undefined ? [] : con).forEach(function (c) {
      e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return e;
  }

  function bao(noiDung, laLoi) {
    var p = $('thongBao');
    p.textContent = noiDung || '';
    p.className = laLoi ? 'loi' : '';
    p.hidden = !noiDung;
  }

  function goi(action, data) {
    // Content-Type text/plain để trình duyệt không gửi preflight (Apps Script không hỗ trợ).
    return fetch(CH.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: token, action: action, data: data || {} })
    }).then(function (r) { return r.json(); }).then(function (kq) {
      if (kq.ok) return kq.data;
      if (kq.code === 'DANG_NHAP') dangXuat();
      throw new Error(kq.error);
    });
  }

  function baoLoi(err) { bao(err.message || 'Không kết nối được máy chủ.', true); }

  function dangXuat() {
    token = '';
    toi = null;
    lanVe++;
    sessionStorage.removeItem('token');
    $('menu').replaceChildren();
    $('nguoi').replaceChildren();
    $('noiDung').replaceChildren();
    $('noiDung').hidden = true;
    $('dangNhap').hidden = false;
  }

  function vaoHeThong() {
    bao('Đang tải...');
    goi('me').then(function (u) {
      toi = u;
      bao('');
      $('dangNhap').hidden = true;
      $('noiDung').hidden = false;
      $('nguoi').replaceChildren(
        el('span', {}, (u.hoTen || u.email) + ' · ' + NHAN[u.vaiTro]),
        el('button', { onclick: function () { bao(''); dangXuat(); } }, 'Đăng xuất')
      );
      var muc = [['Dự án', manDuAn]];
      if (u.vaiTro === 'quan_tri' || u.vaiTro === 'giam_doc') muc.push(['Người dùng', manNguoiDung]);
      $('menu').replaceChildren.apply($('menu'), muc.map(function (m, i) {
        var nut = el('button', {
          className: i === 0 ? 'dangChon' : '',
          onclick: function () {
            Array.prototype.forEach.call($('menu').children, function (n) { n.className = ''; });
            nut.className = 'dangChon';
            bao('');
            m[1]();
          }
        }, m[0]);
        return nut;
      }));
      manDuAn();
    }).catch(baoLoi);
  }

  function bang(cot, dong) {
    return el('div', { className: 'khung' }, el('table', {}, [
      el('thead', {}, el('tr', {}, cot.map(function (c) { return el('th', {}, c); }))),
      el('tbody', {}, dong.length ? dong.map(function (d) {
        return el('tr', {}, d.map(function (o) { return el('td', {}, o); }));
      }) : el('tr', {}, el('td', { colSpan: cot.length }, 'Chưa có dữ liệu.')))
    ]));
  }

  /** truong: [tên, nhãn, kiểu | danh sách [giá trị, nhãn], giá trị, khóa] */
  function bieuMau(truong, khiLuu) {
    var o = {};
    var con = truong.map(function (t) {
      var nhap;
      if (Array.isArray(t[2])) {
        nhap = el('select', {}, t[2].map(function (x) { return el('option', { value: x[0] }, x[1]); }));
      } else {
        nhap = el('input', { type: t[2] });
      }
      if (t[3]) nhap.value = t[3];
      nhap.disabled = !!t[4];
      o[t[0]] = nhap;
      return el('label', {}, [t[1], nhap]);
    });
    var nut = el('button', { className: 'chinh', type: 'submit' }, 'Lưu');
    con.push(nut);
    return el('form', {
      onsubmit: function (ev) {
        ev.preventDefault();
        var d = {};
        Object.keys(o).forEach(function (k) { d[k] = o[k].value; });
        nut.disabled = true;
        bao('Đang lưu...');
        khiLuu(d).catch(function (err) { nut.disabled = false; baoLoi(err); });
      }
    }, con);
  }

  function chonTu(ds) { return ds.map(function (v) { return [v, NHAN[v]]; }); }

  function ve(cac) { $('noiDung').replaceChildren.apply($('noiDung'), cac); }

  /* ----- Dự án ----- */

  function manDuAn() {
    var lan = ++lanVe;
    ve([el('p', {}, 'Đang tải...')]);
    goi('dsDuAn').then(function (ds) {
      if (lan !== lanVe) return;
      var quanLy = toi.vaiTro === 'quan_tri' || toi.vaiTro === 'giam_doc';
      var cot = ['Mã', 'Tên dự án', 'Khách hàng', 'Trạng thái', 'Công việc', 'Hồ sơ', 'Tài chính'];
      if (quanLy) cot.push('');
      var khung = el('div');
      var dong = ds.map(function (d) {
        var h = [d.maDA, d.ten, d.khachHang, NHAN[d.trangThai] || d.trangThai,
          NHAN[d.quyen.quyenDA], NHAN[d.quyen.quyenHS], NHAN[d.quyen.quyenTC]];
        if (quanLy) {
          h.push(el('span', {}, [
            el('button', { onclick: function () { formDuAn(khung, d); } }, 'Sửa'), ' ',
            el('button', { onclick: function () { manThanhVien(d); } }, 'Phân quyền')
          ]));
        }
        return h;
      });
      var cac = [el('h1', {}, 'Dự án'), bang(cot, dong)];
      if (quanLy) {
        cac.push(el('p', {}, el('button', { onclick: function () { formDuAn(khung); } }, 'Thêm dự án')), khung);
      }
      ve(cac);
    }).catch(baoLoi);
  }

  function formDuAn(khung, d) {
    khung.replaceChildren(el('h2', {}, d ? 'Sửa dự án ' + d.maDA : 'Thêm dự án'), bieuMau([
      ['maDA', 'Mã dự án', 'text', d && d.maDA, !!d],
      ['ten', 'Tên dự án', 'text', d && d.ten],
      ['khachHang', 'Khách hàng', 'text', d && d.khachHang],
      ['trangThai', 'Trạng thái', chonTu(['dang_thuc_hien', 'tam_dung', 'hoan_thanh']), d && d.trangThai]
    ], function (moi) {
      moi.themMoi = !d;
      return goi('luuDuAn', moi).then(function () { bao('Đã lưu dự án.'); manDuAn(); });
    }));
  }

  /* ----- Phân quyền theo dự án ----- */

  function manThanhVien(da) {
    var lan = ++lanVe;
    ve([el('p', {}, 'Đang tải...')]);
    Promise.all([goi('dsThanhVien', { maDA: da.maDA }), goi('dsNguoiDung')]).then(function (kq) {
      if (lan !== lanVe) return;
      var thanhVien = kq[0];
      var nguoiDung = kq[1];
      var ten = {};
      nguoiDung.forEach(function (u) { ten[u.email] = u.hoTen; });
      var khung = el('div');

      function form(tv) {
        var dsChon = nguoiDung.filter(function (u) { return u.trangThai === 'hoat_dong' || (tv && u.email === tv.email); })
          .map(function (u) { return [u.email, u.hoTen + ' (' + u.email + ')']; });
        khung.replaceChildren(el('h2', {}, tv ? 'Sửa quyền' : 'Thêm người'), bieuMau([
          ['email', 'Người dùng', dsChon, tv && tv.email, !!tv],
          ['quyenDA', 'Công việc, tiến độ', chonTu(['khong', 'xem', 'sua']), tv ? tv.quyenDA : 'xem'],
          ['quyenHS', 'Hồ sơ kỹ thuật', chonTu(['khong', 'xem_phat_hanh', 'sua']), tv ? tv.quyenHS : 'khong'],
          ['quyenTC', 'Hợp đồng, thanh toán', chonTu(['khong', 'xem']), tv ? tv.quyenTC : 'khong'],
          ['hetHan', 'Hết hạn (bỏ trống = không hạn)', 'date', tv && tv.hetHan]
        ], function (moi) {
          moi.maDA = da.maDA;
          return goi('luuThanhVien', moi).then(function () { bao('Đã lưu quyền.'); manThanhVien(da); });
        }));
      }

      ve([
        el('h1', {}, 'Phân quyền dự án ' + da.maDA + ' - ' + da.ten),
        bang(['Người dùng', 'Email', 'Công việc', 'Hồ sơ', 'Tài chính', 'Hết hạn', ''], thanhVien.map(function (tv) {
          return [ten[tv.email] || '', tv.email, NHAN[tv.quyenDA], NHAN[tv.quyenHS], NHAN[tv.quyenTC], tv.hetHan,
            el('button', { onclick: function () { form(tv); } }, 'Sửa')];
        })),
        el('p', {}, [
          el('button', { onclick: function () { form(); } }, 'Thêm người'), ' ',
          el('button', { onclick: function () { bao(''); manDuAn(); } }, 'Quay lại')
        ]),
        khung
      ]);
    }).catch(baoLoi);
  }

  /* ----- Người dùng ----- */

  function manNguoiDung() {
    var lan = ++lanVe;
    ve([el('p', {}, 'Đang tải...')]);
    goi('dsNguoiDung').then(function (ds) {
      if (lan !== lanVe) return;
      var laQuanTri = toi.vaiTro === 'quan_tri';
      var khung = el('div');

      function form(u) {
        khung.replaceChildren(el('h2', {}, u ? 'Sửa người dùng' : 'Thêm người dùng'), bieuMau([
          ['email', 'Gmail', 'email', u && u.email, !!u],
          ['hoTen', 'Họ tên', 'text', u && u.hoTen],
          ['boPhan', 'Bộ phận', 'text', u && u.boPhan],
          ['vaiTro', 'Vai trò', chonTu(['nhan_vien', 'ke_toan', 'giam_doc', 'quan_tri']), u && u.vaiTro],
          ['trangThai', 'Trạng thái', chonTu(['hoat_dong', 'khoa']), u && u.trangThai]
        ], function (moi) {
          moi.themMoi = !u;
          return goi('luuNguoiDung', moi).then(function () { bao('Đã lưu người dùng.'); manNguoiDung(); });
        }));
      }

      var cot = ['Họ tên', 'Gmail', 'Bộ phận', 'Vai trò', 'Trạng thái'];
      if (laQuanTri) cot.push('');
      var cac = [el('h1', {}, 'Người dùng'), bang(cot, ds.map(function (u) {
        var h = [u.hoTen, u.email, u.boPhan, NHAN[u.vaiTro] || u.vaiTro, NHAN[u.trangThai] || u.trangThai];
        if (laQuanTri) h.push(el('button', { onclick: function () { form(u); } }, 'Sửa'));
        return h;
      }))];
      if (laQuanTri) cac.push(el('p', {}, el('button', { onclick: function () { form(); } }, 'Thêm người dùng')), khung);
      ve(cac);
    }).catch(baoLoi);
  }

  /* ----- Khởi động (gọi khi thư viện đăng nhập Google tải xong) ----- */

  window.khoiDong = function () {
    if (!CH.CLIENT_ID || !CH.API_URL) {
      bao('Chưa cấu hình: điền CLIENT_ID và API_URL trong config.js.', true);
      return;
    }
    google.accounts.id.initialize({
      client_id: CH.CLIENT_ID,
      callback: function (r) {
        token = r.credential;
        sessionStorage.setItem('token', token);
        vaoHeThong();
      }
    });
    google.accounts.id.renderButton($('nutGoogle'), { theme: 'outline', size: 'large', locale: 'vi' });
    if (token) vaoHeThong();
  };
})();
