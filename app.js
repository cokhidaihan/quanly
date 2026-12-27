/* Giao diện web nội bộ Đại Hãn. Phân quyền thật nằm ở Apps Script, ở đây chỉ hiển thị. */
(function () {
  'use strict';

  var CH = window.CAU_HINH;
  var token = sessionStorage.getItem('token') || '';
  var toi = null;
  var QUAN_LY = ['quan_tri', 'chu_tich', 'giam_doc', 'truong_phong'];
  var lanVe = 0; // bỏ kết quả của màn hình cũ khi người dùng đã chuyển màn hình

  var NHAN = {
    quan_tri: 'Quản trị', chu_tich: 'Chủ tịch HĐQT', giam_doc: 'Giám đốc', truong_phong: 'Trưởng phòng', ke_toan: 'Kế toán', nhan_vien: 'Nhân viên',
    hoat_dong: 'Hoạt động', khoa: 'Khóa',
    dang_thuc_hien: 'Đang thực hiện', tam_dung: 'Tạm dừng', hoan_thanh: 'Hoàn thành',
    khong: 'Không', xem: 'Xem', sua: 'Sửa', xem_phat_hanh: 'Xem bản phát hành',
    nhap: 'Nháp', phat_hanh: 'Phát hành', thay_the: 'Thay thế', huy: 'Hủy'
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
    // Màu nút theo việc nút làm.
    if (tag === 'button' && !e.className) {
      var chu = e.textContent;
      if (/^(Thêm|Tải kết quả)/.test(chu)) e.className = 'them';
      else if (/^Hủy/.test(chu)) e.className = 'nguy';
      else if (chu === 'Xem') e.className = 'xem';
    }
    return e;
  }

  function chip(ma) { return el('span', { className: 'chip tt-' + ma }, NHAN[ma] || ma || ''); }

  function tienDo(pt) {
    if (pt === null || pt === undefined || pt === '') return '';
    var thanh = el('i');
    thanh.style.width = Math.max(0, Math.min(100, Number(pt) || 0)) + '%';
    return el('span', { className: 'tienDo' + (Number(pt) >= 100 ? ' xong' : '') }, [el('span', {}, thanh), el('b', {}, pt + '%')]);
  }

  /** Tên file kèm nhãn loại (PDF, XLSX, DWG...). */
  function tenKemLoai(tenFile) {
    var duoi = (String(tenFile).match(/\.([A-Za-z0-9]{1,5})$/) || ['', 'file'])[1].toLowerCase();
    var nhom = /^pdf$/.test(duoi) ? 'pdf' : /^(xls|xlsx|xlsm|csv)$/.test(duoi) ? 'excel' : /^docx?$/.test(duoi) ? 'word'
      : /^(dwg|dxf)$/.test(duoi) ? 'cad' : /^(zip|rar|7z)$/.test(duoi) ? 'nen' : /^(jpe?g|png|gif|webp|bmp)$/.test(duoi) ? 'anhf' : 'khac';
    return el('span', { className: 'tenFile' }, [el('em', { className: 'loai ' + nhom }, duoi.toUpperCase()), el('span', {}, tenFile)]);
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
      var muc = [['Tổng quan', manTongQuan], ['Dự án', manDuAn]];
      if (u.coMua) muc.push(['Mua hàng', manMuaHang]);
      if (u.coTC) muc.push(['Tài chính', manTaiChinh]);
      if (QUAN_LY.indexOf(u.vaiTro) >= 0) muc.push(['Người dùng', manNguoiDung]);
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
      manTongQuan();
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
        nhap = el('input', t[2] === 'files' ? { type: 'file', multiple: true } : { type: t[2] });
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
        Object.keys(o).forEach(function (k) { d[k] = o[k].type !== 'file' ? o[k].value : o[k].multiple ? Array.prototype.slice.call(o[k].files) : o[k].files[0]; });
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
      var quanLy = QUAN_LY.indexOf(toi.vaiTro) >= 0;
      var cot = ['Mã', 'Tên dự án', 'Khách hàng', 'Trạng thái', 'Hạn', 'Tiến độ', 'Trễ hạn', 'Công việc', 'Hồ sơ', 'Tài chính', ''];
      if (quanLy) cot.push('');
      var khung = el('div');
      var dong = ds.map(function (d) {
        var ten = d.quyen.quyenDA === 'khong' ? d.ten
          : el('button', { className: 'lienKet', onclick: function () { manCongViec(d.maDA); } }, d.ten);
        var h = [d.maDA, ten, d.khachHang, chip(d.trangThai), ngayVN(d.han),
          tienDo(d.tienDo),
          d.treHan ? el('span', { className: 'tre' }, String(d.treHan)) : '',
          NHAN[d.quyen.quyenDA], NHAN[d.quyen.quyenHS], NHAN[d.quyen.quyenTC],
          d.quyen.quyenDA === 'khong' && d.quyen.quyenHS === 'khong' && d.quyen.quyenTC === 'khong' ? ''
            : el('button', { onclick: function () { (d.quyen.quyenDA === 'khong' ? manHoSo : manCongViec)(d.maDA); } }, 'Mở')];
        if (quanLy) {
          h.push(el('span', {}, [
            el('button', { onclick: function () { formDuAn(khung, d); } }, 'Sửa'), ' ',
            toi.vaiTro !== 'quan_tri' ? '' : el('button', { onclick: function () { manThanhVien(d); } }, 'Phân quyền')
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
      ['trangThai', 'Trạng thái', chonTu(['dang_thuc_hien', 'tam_dung', 'hoan_thanh']), d && d.trangThai],
      ['ngayBatDau', 'Ngày bắt đầu', 'date', d && d.ngayBatDau],
      ['han', 'Hạn hoàn thành', 'date', d && d.han]
    ], function (moi) {
      moi.themMoi = !d;
      return goi('luuDuAn', moi).then(function () { bao('Đã lưu dự án.'); manDuAn(); });
    }));
  }

  /* ----- Tổng quan ----- */

  function ngayVN(s) { return s ? s.split('-').reverse().join('/') : ''; }

  function oHan(v) { return v.treHan ? el('span', { className: 'tre' }, ngayVN(v.han) + ' (trễ)') : ngayVN(v.han); }

  function manTongQuan() {
    var lan = ++lanVe;
    ve([el('p', {}, 'Đang tải...')]);
    goi('tongQuan').then(function (ds) {
      if (lan !== lanVe) return;
      function bangViec(viec) {
        return bang(['Dự án', 'Công việc', 'Người làm', 'Hạn', 'Hoàn thành'], viec.map(function (v) {
          return [el('button', { className: 'lienKet', onclick: function () { manCongViec(v.maDA); } }, v.maDA + ' - ' + v.tenDA),
            v.noiDung, v.tenNguoiLam, oHan(v), tienDo(v.phanTram)];
        }));
      }
      var cuaToi = ds.filter(function (v) { return v.cuaToi; });
      var tre = ds.filter(function (v) { return v.treHan; });
      function the(so, nhan, lop) { return el('div', { className: 'the ' + lop }, [el('b', {}, String(so)), el('span', {}, nhan)]); }
      function mucViec(ten, viec, lop) {
        return el('section', { className: 'muc ' + lop }, [el('h2', {}, [ten, el('span', { className: 'dem' }, String(viec.length))]), bangViec(viec)]);
      }
      ve([
        el('h1', {}, 'Tổng quan'),
        el('div', { className: 'cacThe' }, [the(cuaToi.length, 'Việc của tôi', 'xanh'), the(tre.length, 'Việc trễ hạn', 'cam')]),
        mucViec('Việc của tôi', cuaToi, 'muc-viec'), mucViec('Việc trễ hạn', tre, 'muc-tre')
      ]);
    }).catch(baoLoi);
  }

  /* ----- Công việc của dự án ----- */

  function manCongViec(maDA) {
    var lan = ++lanVe;
    Array.prototype.forEach.call($('menu').children, function (n) { n.className = n.textContent === 'Dự án' ? 'dangChon' : ''; });
    ve([el('p', {}, 'Đang tải...')]);
    goi('dsCongViec', { maDA: maDA }).then(function (kq) {
      if (lan !== lanVe) return;
      var da = kq.duAn;
      var duocSua = da.quyen.quyenDA === 'sua';
      var khung = el('div');
      var hopHoSo = el('div');

      function luu(d, thongBao) {
        d.maDA = maDA;
        return goi('luuCongViec', d).then(function () { bao(thongBao); manCongViec(maDA); });
      }

      function form(v) {
        var dsChon = [['', '(chưa giao)']].concat(kq.nguoiLam.map(function (u) { return [u.email, u.hoTen]; }));
        // Giữ người đã giao dù người đó không còn trong dự án.
        if (v && v.nguoiLam && !kq.nguoiLam.some(function (u) { return u.email === v.nguoiLam; })) {
          dsChon.push([v.nguoiLam, v.tenNguoiLam]);
        }
        khung.replaceChildren(el('h2', {}, v ? 'Sửa công việc' : 'Thêm công việc'), bieuMau([
          ['noiDung', 'Nội dung', 'text', v && v.noiDung],
          ['nguoiLam', 'Người làm', dsChon, v && v.nguoiLam],
          ['han', 'Hạn', 'date', v && v.han],
          ['phanTram', '% hoàn thành', 'number', v ? String(v.phanTram) : '0'],
          ['ghiChu', 'Ghi chú', 'text', v && v.ghiChu]
        ], function (moi) {
          if (v) moi.id = v.id;
          return luu(moi, 'Đã lưu công việc.');
        }));
        if (v) {
          khung.appendChild(el('p', {}, el('button', {
            onclick: function () {
              if (!window.confirm('Hủy công việc "' + v.noiDung + '"?')) return;
              var d = Object.assign({}, v, { huy: true });
              luu(d, 'Đã hủy công việc.').catch(baoLoi);
            }
          }, 'Hủy công việc này')));
        }
      }

      var cot = ['Nội dung', 'Người làm', 'Hạn', 'Hoàn thành', 'Ghi chú'];
      if (duocSua) cot.push('');
      var bangViec = bang(cot, kq.viec.map(function (v) {
        var h = [el('strong', {}, v.noiDung), v.tenNguoiLam, oHan(v), tienDo(v.phanTram), v.ghiChu];
        if (duocSua) h.push(el('button', { onclick: function () { form(v); } }, 'Cập nhật'));
        return h;
      }));
      // Dưới mỗi công việc có một dòng con chứa file, veHoSo điền nội dung.
      var oViec = {};
      var dongViec = bangViec.querySelectorAll('tbody tr');
      kq.viec.forEach(function (v, i) {
        var o = el('td', { colSpan: cot.length });
        oViec[v.id] = o;
        dongViec[i].after(el('tr', { className: 'fileViec' }, o));
      });
      hopHoSo.oViec = oViec;
      hopHoSo.xemViec = el('div');
      var mucViec = el('section', { className: 'muc muc-viec' }, [
        el('h2', {}, ['Công việc', el('span', { className: 'dem' }, String(kq.viec.length))]),
        bangViec,
        el('p', {}, duocSua ? el('button', { onclick: function () { form(); } }, 'Thêm công việc') : ''),
        khung,
        hopHoSo.xemViec
      ]);
      hopHoSo.nav = el('nav', { className: 'dieuHuong' });
      hopHoSo.mucViec = mucViec;
      hopHoSo.mucTC = da.quyen.quyenTC !== 'khong' ? taoMucTC(maDA) : null;
      hopHoSo.mucMua = taoMucMua(maDA);
      var cac = [
        el('div', { className: 'tieuDeDA' }, [
          el('button', { onclick: function () { bao(''); manDuAn(); } }, '← Danh sách dự án'),
          el('h1', {}, da.maDA + ' - ' + da.ten),
          el('p', {}, [chip(da.trangThai), el('span', {}, [da.khachHang, da.ngayBatDau && 'Bắt đầu ' + ngayVN(da.ngayBatDau), da.han && 'Hạn ' + ngayVN(da.han)]
            .filter(Boolean).join(' · '))])
        ]),
        hopHoSo.nav,
        mucViec,
        hopHoSo,
        hopHoSo.mucMua,
        hopHoSo.mucTC || ''
      ];
      ve(cac);
      veHoSo(maDA, hopHoSo);
    }).catch(baoLoi);
  }

  /* ----- Hồ sơ kỹ thuật, hình ảnh, đính kèm ----- */

  var HANG_MUC = { CVV: 'Cửa van vận hành', CSC: 'Cửa van sửa chữa', LCR: 'Lưới chắn rác', DOA: 'Đường ống áp lực',
    CTR: 'Cầu trục, cổng trục, palăng', KCT: 'Kết cấu thép khác', CHG: 'Chung cả dự án' };
  var LOAI_HS = { BV: 'Bản vẽ', TM: 'Thuyết minh tính toán', BOM: 'Bảng kê vật tư', QT: 'Quy trình', BPTC: 'Biện pháp thi công',
    CL: 'Chứng chỉ vật liệu', KT: 'Kết quả kiểm tra', NT: 'Nghiệm thu kỹ thuật', HC: 'Hoàn công', VH: 'Vận hành, bảo trì' };
  var NHOM = { HS: 'Hồ sơ kỹ thuật', HA: 'Hình ảnh', TL: 'Tài liệu đính kèm', CV: 'Công văn đến - đi' };
  var LOAI_CV = { CVDEN: 'Công văn đến', CVDI: 'Công văn đi' };
  var MAX_FILE = 20 * 1024 * 1024;

  function nhomCua(loai) { return LOAI_CV[loai] ? 'CV' : ['HA', 'TL', 'GV', 'KQ', 'TCF'].indexOf(loai) >= 0 ? loai : 'HS'; }

  function docBase64(blob) {
    return new Promise(function (xong, hong) {
      var r = new FileReader();
      r.onload = function () { xong(String(r.result).split(',')[1] || ''); };
      r.onerror = function () { hong(new Error('Không đọc được file.')); };
      r.readAsDataURL(blob);
    });
  }

  /** Ảnh lớn được thu về cạnh dài 1920 px, lưu JPEG. */
  function thuNho(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || !window.createImageBitmap) return Promise.resolve(file);
    return createImageBitmap(file).then(function (anh) {
      var tl = Math.min(1, 1920 / Math.max(anh.width, anh.height));
      if (tl === 1 && file.size < 1024 * 1024) return file;
      var c = el('canvas', { width: Math.round(anh.width * tl), height: Math.round(anh.height * tl) });
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(anh, 0, 0, c.width, c.height);
      return new Promise(function (xong) {
        c.toBlob(function (b) {
          xong(b ? new File([b], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }) : file);
        }, 'image/jpeg', 0.85);
      });
    }).catch(function () { return file; });
  }

  /** Chỉ PDF và ảnh được mở trong trang; loại file lấy theo đuôi để HTML/SVG không chạy được trên web. */
  var LOAI_XEM = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };
  var urlDangXem = null;

  function loaiXem(tenFile) { return LOAI_XEM[String(tenFile).split('.').pop().toLowerCase()]; }

  // PDF do web tự vẽ bằng PDF.js: nhiều trình duyệt, điện thoại không hiện PDF trong khung.
  var PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';
  var thuVienPdf = null;

  function napPdfJs() {
    if (!thuVienPdf) {
      thuVienPdf = import(PDFJS + 'legacy/build/pdf.min.mjs').then(function (lib) {
        lib.GlobalWorkerOptions.workerSrc = PDFJS + 'legacy/build/pdf.worker.min.mjs';
        return lib;
      }).catch(function (err) { thuVienPdf = null; throw err; });
    }
    return thuVienPdf;
  }

  /** Vẽ PDF vào khung cuộn; trang nào cuộn tới mới vẽ. Trả về phần tử gồm nút thu phóng và khung. */
  function xemPdf(mang) {
    var hop = el('div', { className: 'xemPdf' }, el('p', {}, 'Đang mở PDF...'));
    var tiLe = 1, quanSat = null, tep = null, trangDau = null;
    var cot = el('div', { className: 'dsTrang', hidden: true });
    var soTrang = el('span');
    var dangO = 0;

    /** Đánh dấu trang đang đọc ở cột thu nhỏ. */
    function danhDau() {
      var moc = hop.getBoundingClientRect().top + hop.clientHeight / 3;
      var so = 1;
      Array.prototype.forEach.call(hop.children, function (o, i) {
        if (o.getBoundingClientRect().top <= moc) so = i + 1;
      });
      if (hop.scrollTop > 0 && hop.scrollTop + hop.clientHeight >= hop.scrollHeight - 2) so = tep.numPages;
      soTrang.textContent = 'Trang ' + so + ' / ' + tep.numPages;
      if (so === dangO) return;
      if (dangO) cot.children[dangO - 1].classList.remove('dang');
      dangO = so;
      var nut = cot.children[so - 1];
      nut.classList.add('dang');
      var tren = nut.offsetTop, duoi = tren + nut.offsetHeight;
      if (tren < cot.scrollTop) cot.scrollTop = tren - 8;
      else if (duoi > cot.scrollTop + cot.clientHeight) cot.scrollTop = duoi - cot.clientHeight + 8;
    }

    function denTrang(so) {
      hop.scrollTop += hop.children[so - 1].getBoundingClientRect().top - hop.getBoundingClientRect().top - 8;
    }

    function dungCot() {
      var quanSatCot = new IntersectionObserver(function (ds) {
        ds.forEach(function (d) {
          if (!d.isIntersecting) return;
          quanSatCot.unobserve(d.target);
          veTrang(d.target);
        });
      }, { root: cot, rootMargin: '300px' });
      var cac = [], anh = [];
      for (var i = 1; i <= tep.numPages; i++) {
        var o = el('div', { className: 'anhNho' });
        o.dataset.so = i;
        o.style.aspectRatio = trangDau.width + ' / ' + trangDau.height;
        anh.push(o);
        cac.push(el('button', { type: 'button', title: 'Trang ' + i, onclick: denTrang.bind(null, i) }, [o, String(i)]));
      }
      cot.replaceChildren.apply(cot, cac);
      cot.hidden = tep.numPages < 2;
      anh.forEach(function (o) { quanSatCot.observe(o); });
    }

    hop.addEventListener('scroll', function () { if (tep && dangO) danhDau(); });

    function veTrang(o) {
      tep.getPage(Number(o.dataset.so)).then(function (trang) {
        var goc = trang.getViewport({ scale: 1 });
        var vp = trang.getViewport({ scale: o.clientWidth / goc.width });
        // Giới hạn số điểm ảnh để bản vẽ khổ lớn không làm treo điện thoại.
        var net = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(16e6 / (vp.width * vp.height)));
        var c = el('canvas', { width: Math.floor(vp.width * net), height: Math.floor(vp.height * net) });
        o.style.aspectRatio = goc.width + ' / ' + goc.height;
        o.replaceChildren(c);
        return trang.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: [net, 0, 0, net, 0, 0] }).promise;
      }).catch(function () { o.textContent = 'Không vẽ được trang ' + o.dataset.so + '.'; });
    }

    function veLai() {
      if (!tep) return;
      if (quanSat) quanSat.disconnect();
      var viTri = hop.scrollTop / hop.scrollHeight || 0; // giữ chỗ đang đọc khi thu phóng
      quanSat = new IntersectionObserver(function (ds) {
        ds.forEach(function (d) {
          if (!d.isIntersecting) return;
          quanSat.unobserve(d.target);
          veTrang(d.target);
        });
      }, { root: hop, rootMargin: '600px' });
      var cac = [];
      for (var i = 1; i <= tep.numPages; i++) {
        var o = el('div', { className: 'trang' });
        o.dataset.so = i;
        o.style.width = tiLe * 100 + '%';
        o.style.aspectRatio = trangDau.width + ' / ' + trangDau.height;
        cac.push(o);
      }
      hop.replaceChildren.apply(hop, cac);
      hop.scrollTop = viTri * hop.scrollHeight;
      cac.forEach(function (o) { quanSat.observe(o); });
    }

    function thuPhong(he) {
      tiLe = Math.min(4, Math.max(0.5, tiLe * he));
      veLai();
    }

    napPdfJs().then(function (lib) {
      return lib.getDocument({
        data: mang, isEvalSupported: false,
        cMapUrl: PDFJS + 'cmaps/', cMapPacked: true, standardFontDataUrl: PDFJS + 'standard_fonts/'
      }).promise;
    }).then(function (t) {
      tep = t;
      return t.getPage(1);
    }).then(function (trang) {
      trangDau = trang.getViewport({ scale: 1 });
      dungCot();
      veLai();
      danhDau();
    }).catch(function () {
      hop.replaceChildren(el('p', {}, 'Không mở được PDF trên web. Anh/chị bấm "Lưu về máy" để xem.'));
    });

    return el('div', {}, [el('p', {}, [
      el('button', { onclick: function () { thuPhong(1 / 1.3); } }, 'Thu nhỏ'), ' ',
      el('button', { onclick: function () { thuPhong(1.3); } }, 'Phóng to'), ' ', soTrang
    ]), el('div', { className: 'khungPdf' }, [cot, hop])]);
  }

  function moFile(h, khung, xem) {
    bao('Đang tải file...');
    goi('taiXuong', { id: h.id }).then(function (f) {
      if (f.lon) {
        bao('File trên 20 MB, không mở qua web được. Nhờ quản trị chia sẻ file này trên Drive: ' + f.tenFile, true);
        return;
      }
      bao('');
      var nhiPhan = atob(f.duLieu);
      var mang = new Uint8Array(nhiPhan.length);
      for (var i = 0; i < nhiPhan.length; i++) mang[i] = nhiPhan.charCodeAt(i);
      var mime = xem && loaiXem(f.tenFile);
      var url = URL.createObjectURL(new Blob([mang], { type: mime || 'application/octet-stream' }));
      var luu = el('a', { href: url, download: f.tenFile }, 'Lưu về máy: ' + f.tenFile);
      if (urlDangXem) URL.revokeObjectURL(urlDangXem);
      urlDangXem = url;
      if (!mime) {
        khung.replaceChildren(el('p', {}, luu));
        luu.click();
        return;
      }
      var dong = el('button', {
        onclick: function () { khung.replaceChildren(); URL.revokeObjectURL(url); urlDangXem = null; }
      }, 'Đóng');
      var thanh = [dong, ' ', luu];
      var noiDung = mime === 'application/pdf' ? xemPdf(mang) : el('img', { src: url, alt: h.ten, className: 'anh' });
      khung.replaceChildren(el('h2', {}, h.ten), el('p', {}, thanh), noiDung);
      khung.scrollIntoView();
    }).catch(baoLoi);
  }

  /** Màn hình dự án cho người chỉ có quyền hồ sơ (không xem được công việc). */
  function manHoSo(maDA) {
    ++lanVe;
    Array.prototype.forEach.call($('menu').children, function (n) { n.className = n.textContent === 'Dự án' ? 'dangChon' : ''; });
    var tieuDe = el('h1', {}, maDA);
    var hop = el('div');
    var hopTC = el('div');
    ve([tieuDe, hop, hopTC, el('p', {}, el('button', { onclick: function () { bao(''); manDuAn(); } }, 'Danh sách dự án'))]);
    veHoSo(maDA, hop, '', function (da) {
      tieuDe.textContent = da.maDA + ' - ' + da.ten;
      if (da.quyen.quyenTC !== 'khong') hopTC.replaceChildren(taoMucMua(maDA), taoMucTC(maDA));
      else if (da.quyen.quyenDA !== 'khong') hopTC.replaceChildren(taoMucMua(maDA));
    });
  }

  /** Ba mục hồ sơ, hình ảnh, đính kèm xếp dọc trong phần tử hop. Gọi lại để làm mới mà không vẽ lại cả trang. */
  function veHoSo(maDA, hop, tuKhoa, khiXong) {
    var lan = lanVe;
    if (!hop.firstChild) hop.replaceChildren(el('p', {}, 'Đang tải hồ sơ...'));
    goi('dsHoSo', { maDA: maDA }).then(function (kq) {
      if (lan !== lanVe) return;
      if (khiXong) khiXong(kq.duAn);
      var q = kq.duAn.quyen;
      var suaHS = q.quyenHS === 'sua';
      // Khung nhập liệu và khung xem file dùng chung, chuyển tới mục vừa bấm.
      var khung = el('div');
      var xemFile = el('div');
      var tenViec = {};
      kq.viec.forEach(function (v) { tenViec[v.id] = v.noiDung; });
      kq.hoSo.forEach(function (h) { if (h.maHoSo) tenViec[h.id] = h.maHoSo + ' R' + h.rev; });

      function doiTT(h, tt, hoi) {
        if (!window.confirm(hoi)) return;
        goi('doiTrangThai', { id: h.id, trangThai: tt }).then(function () { veHoSo(maDA, hop, oTim.value); }).catch(baoLoi);
      }

      function form(nhom, goc, fileDrive) {
        var oFile = el('input', { type: 'file' });
        if (nhom === 'HA') { oFile.accept = 'image/*'; oFile.multiple = !goc; }
        var oLoai = el('select', {}, Object.keys(LOAI_HS).map(function (k) { return el('option', { value: k }, k + ' - ' + LOAI_HS[k]); }));
        var oHM = el('select', {}, Object.keys(HANG_MUC).map(function (k) { return el('option', { value: k }, k + ' - ' + HANG_MUC[k]); }));
        var oTen = el('input', { type: 'text' });
        var oGhiChu = el('input', { type: 'text' });
        var oGan = el('select', {}, [el('option', { value: '' }, '(không)')].concat(Object.keys(tenViec).map(function (id) {
          return el('option', { value: id }, tenViec[id]);
        })));
        var oDrive = fileDrive && el('select', {}, fileDrive.map(function (f) { return el('option', { value: f.fileId }, f.ten); }));
        var nut = el('button', { className: 'chinh', type: 'submit' }, 'Lưu');
        var o = [el('label', {}, [oDrive ? 'File trên Drive' : nhom === 'HA' ? 'File (tối đa 20 MB)' : 'File (tối đa 20 MB: PDF, Word, Excel, DWG, ZIP, RAR...)', oDrive || oFile])];
        if (!goc) {
          if (nhom === 'HS') o.push(el('label', {}, ['Loại', oLoai]));
          o.push(el('label', {}, ['Hạng mục', oHM]));
          o.push(el('label', {}, [nhom === 'HA' ? 'Tên (bỏ trống = tên file)' : 'Tên', oTen]));
        }
        o.push(el('label', {}, ['Ghi chú', oGhiChu]));
        if (nhom !== 'HS') o.push(el('label', {}, ['Gắn với công việc, hồ sơ', oGan]));
        o.push(nut);

        function gui(file) {
          var d = {
            maDA: maDA, goc: goc && goc.id, loai: nhom === 'HS' ? oLoai.value : nhom, hangMuc: oHM.value,
            ten: oTen.value.trim() || (nhom === 'HA' && file ? file.name : ''), ghiChu: oGhiChu.value, lienKet: oGan.value
          };
          if (oDrive) { d.fileId = oDrive.value; return goi('taiLen', d); }
          return thuNho(file).then(function (f) {
            if (f.size > MAX_FILE) throw new Error(f.name + ' quá 20 MB. Chép thẳng vào thư mục dự án trên Drive rồi bấm "Lấy file từ Drive".');
            d.tenFile = f.name;
            d.mime = f.type;
            return docBase64(f).then(function (b) { d.duLieu = b; return goi('taiLen', d); });
          });
        }

        khung.replaceChildren(el('h2', {}, goc ? 'Revision mới của ' + goc.maHoSo : 'Thêm ' + NHOM[nhom].toLowerCase()), el('form', {
          onsubmit: function (ev) {
            ev.preventDefault();
            var files = oDrive ? [null] : Array.prototype.slice.call(oFile.files);
            if (!files.length) { bao('Chưa chọn file.', true); return; }
            nut.disabled = true;
            var i = 0;
            (function tiep() {
              if (i >= files.length) { bao('Đã lưu ' + files.length + ' file.'); veHoSo(maDA, hop, oTim.value); return; }
              bao('Đang tải lên ' + (i + 1) + '/' + files.length + '...');
              gui(files[i]).then(function () { i++; tiep(); }).catch(function (err) {
                nut.disabled = false;
                bao((i ? 'Đã lưu ' + i + ' file, còn lại chưa lưu. ' : '') + err.message, true);
              });
            })();
          }
        }, o));
      }

      function nutCua(nhom, h, muc) {
        var cac = [el('button', { onclick: function () { muc.appendChild(xemFile); xemFile.replaceChildren(); moFile(h, xemFile); } }, 'Tải')];
        if (loaiXem(h.tenFile)) cac.unshift(el('button', { onclick: function () { muc.appendChild(xemFile); xemFile.replaceChildren(); moFile(h, xemFile, true); } }, 'Xem'), ' ');
        var sua = nhom === 'CV' ? q.congVan : suaHS || (h.loai === 'HA' && q.quyenDA === 'sua');
        if (sua && h.trangThai !== 'huy') {
          if (h.trangThai === 'nhap') {
            cac.push(' ', el('button', { onclick: function () { doiTT(h, 'phat_hanh', 'Phát hành ' + h.maHoSo + ' R' + h.rev + '?'); } }, 'Phát hành'));
          }
          cac.push(' ', el('button', { onclick: function () { muc.appendChild(khung); (nhom === 'CV' ? formCV : formSua)(h); } }, 'Sửa'));
          if (h.maHoSo) cac.push(' ', el('button', { onclick: function () { muc.appendChild(khung); form(nhom, h); } }, 'Rev mới'));
          cac.push(' ', el('button', { onclick: function () { doiTT(h, 'huy', 'Hủy "' + h.ten + '"?'); } }, 'Hủy'));
        }
        return el('span', {}, cac);
      }

      var oTim = el('input', { type: 'search', placeholder: 'Tìm theo mã, tên, hạng mục...', value: tuKhoa || '' });

      // Không có quyền hồ sơ thì máy chủ không trả hồ sơ, đính kèm nên không hiện hai mục đó.
      hop.dangMo = hop.dangMo || {};
      var cacMuc = Object.keys(NHOM).filter(function (nhom) {
        if (nhom === 'CV') return q.congVan || q.quyenDA !== 'khong';
        return nhom === 'HA' ? q.quyenDA !== 'khong' || suaHS : q.quyenHS !== 'khong';
      }).map(function (nhom) {
        var khungBang = el('div');
        var muc = el('section', { className: 'muc muc-' + nhom });
        function veBang() {
          var k = oTim.value.trim().toLowerCase();
          var ds = kq.hoSo.filter(function (h) {
            return nhomCua(h.loai) === nhom && [h.maHoSo, h.soVB, h.noiGN, LOAI_CV[h.loai], h.ten, h.ghiChu, nhom === 'CV' ? '' : HANG_MUC[h.hangMuc], LOAI_HS[h.loai]]
              .join(' ').toLowerCase().indexOf(k) >= 0;
          }).reverse();
          if (nhom === 'CV') {
            ds.sort(function (a, b) { return String(b.ngayVB).localeCompare(String(a.ngayVB)); });
            khungBang.replaceChildren(bang(['Loại', 'Số / ký hiệu', 'Ngày', 'Nơi gửi / nhận', 'Trích yếu', 'Người nhập', ''], ds.map(function (h) {
              return [el('span', { className: 'chip ' + h.loai }, h.loai === 'CVDEN' ? 'Đến' : 'Đi'), el('strong', {}, h.soVB), ngayVN(h.ngayVB), h.noiGN,
                el('div', {}, [el('div', {}, h.ten), tenKemLoai(h.tenFile), h.ghiChu ? el('div', {}, h.ghiChu) : '']), h.tenNguoiTai, nutCua(nhom, h, muc)];
            })));
            return;
          }
          var cot = nhom === 'HS' ? ['Mã hồ sơ', 'Rev', 'Tên', 'Loại', 'Trạng thái', 'Ngày', 'Người tải', '']
            : ['Tên', 'Hạng mục', 'Gắn với', 'Ghi chú', 'Ngày', 'Người tải', ''];
          khungBang.replaceChildren(bang(cot, ds.map(function (h) {
            return nhom === 'HS'
              ? [el('strong', {}, h.maHoSo), 'R' + h.rev, h.ten, LOAI_HS[h.loai] || h.loai, chip(h.trangThai), ngayVN(h.ngayTai), h.tenNguoiTai, nutCua(nhom, h, muc)]
              : [h.ten, HANG_MUC[h.hangMuc] || '', tenViec[h.lienKet] || '', h.ghiChu, ngayVN(h.ngayTai), h.tenNguoiTai, nutCua(nhom, h, muc)];
          })));
        }
        oTim.addEventListener('input', veBang);
        veBang();

        var duoi = [];
        if (nhom === 'CV') {
          if (q.congVan) duoi.push(el('button', { onclick: function () { muc.appendChild(khung); formCV(); } }, 'Thêm công văn'));
        } else if (suaHS || (nhom === 'HA' && q.quyenDA === 'sua')) {
          duoi.push(el('button', { onclick: function () { muc.appendChild(khung); form(nhom); } }, 'Thêm ' + NHOM[nhom].toLowerCase()), ' ');
        }
        if (suaHS && nhom !== 'CV') {
          duoi.push(el('button', {
            onclick: function () {
              bao('Đang đọc thư mục Drive...');
              goi('dsFileCho', { maDA: maDA }).then(function (ds) {
                if (!ds.length) { bao('Thư mục dự án trên Drive không có file mới.'); return; }
                bao('');
                muc.appendChild(khung);
                form(nhom, null, ds);
              }).catch(baoLoi);
            }
          }, 'Lấy file từ Drive'));
        }
        var tong = kq.hoSo.filter(function (h) { return nhomCua(h.loai) === nhom; }).length;
        var tieuDe = el('h2', { tabIndex: 0, title: 'Bấm để mở hoặc thu gọn' }, [NHOM[nhom], el('span', { className: 'dem' }, String(tong))]);
        tieuDe.setAttribute('role', 'button');
        // Mặc định thu gọn; mục đã mở vẫn mở sau khi lưu, tải file.
        muc.mo = function (mo) {
          hop.dangMo[nhom] = mo;
          muc.classList.toggle('thuGon', !mo);
          tieuDe.setAttribute('aria-expanded', String(mo));
        };
        tieuDe.addEventListener('click', function () { muc.mo(!hop.dangMo[nhom]); });
        tieuDe.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); muc.mo(!hop.dangMo[nhom]); }
        });
        muc.classList.add('gapDuoc');
        muc.mo(!!hop.dangMo[nhom]);
        // Đang tìm mà mục có kết quả thì mở ra.
        oTim.addEventListener('input', function () {
          if (oTim.value.trim() && khungBang.querySelector('tbody td:not([colspan])')) muc.mo(true);
        });
        muc.append(tieuDe, khungBang, el('p', {}, duoi));
        return muc;
      });

      hop.replaceChildren.apply(hop, (cacMuc.length ? [el('p', { className: 'thanhTim' }, oTim)] : []).concat(cacMuc));

      // Thanh chuyển nhanh giữa các mục.
      if (hop.nav) {
        hop.nav.replaceChildren.apply(hop.nav, [hop.mucViec].concat(cacMuc, hop.mucMua || [], hop.mucTC || []).map(function (muc) {
          var tieuDe = muc.querySelector('h2');
          return el('button', { className: muc.className.split(' ')[1], onclick: function () { if (muc.mo) muc.mo(true); muc.scrollIntoView({ behavior: 'smooth' }); } },
            [tieuDe.firstChild.textContent, el('span', { className: 'dem' }, tieuDe.lastChild.textContent)]);
        }));
      }

      function formSua(h) {
        var cuaViec = h.loai === 'GV' || h.loai === 'KQ';
        var daPhatHanh = h.maHoSo && h.trangThai !== 'nhap';
        var tenHienTai = cuaViec ? h.tenFile.replace(/\.[A-Za-z0-9]{1,8}$/, '') : h.ten;
        var truong = [];
        if (!daPhatHanh) truong.push(['ten', cuaViec ? 'Tên file (không gồm đuôi)' : 'Tên', 'text', tenHienTai]);
        if (h.loai === 'HA' || h.loai === 'TL') {
          truong.push(['hangMuc', 'Hạng mục', Object.keys(HANG_MUC).map(function (k) { return [k, HANG_MUC[k]]; }), h.hangMuc]);
          truong.push(['lienKet', 'Gắn với công việc, hồ sơ', [['', '(không)']].concat(Object.keys(tenViec).map(function (id) { return [id, tenViec[id]]; })), h.lienKet]);
        }
        truong.push(['ghiChu', 'Ghi chú', 'text', h.ghiChu]);
        khung.replaceChildren(el('h2', {}, 'Sửa: ' + (h.maHoSo ? h.maHoSo + ' R' + h.rev : h.tenFile)), bieuMau(truong, function (moi) {
          moi.id = h.id;
          if (daPhatHanh) moi.ten = h.ten;
          return goi('suaHoSo', moi).then(function () { bao('Đã lưu.'); veHoSo(maDA, hop, oTim.value); });
        }), el('p', {}, el('button', { onclick: function () { khung.replaceChildren(); } }, 'Đóng')));
        khung.scrollIntoView({ block: 'nearest' });
      }

      /** Thêm (h trống) hoặc sửa một công văn. */
      function formCV(h) {
        var truong = [
          ['loai', 'Loại', Object.keys(LOAI_CV).map(function (k) { return [k, LOAI_CV[k]]; }), h && h.loai],
          ['soVB', 'Số / ký hiệu', 'text', h && h.soVB],
          ['ngayVB', 'Ngày công văn', 'date', h && h.ngayVB],
          ['noiGN', 'Nơi gửi (đến) / nơi nhận (đi)', 'text', h && h.noiGN],
          ['ten', 'Trích yếu', 'text', h && h.ten],
          ['ghiChu', 'Ghi chú', 'text', h && h.ghiChu]
        ];
        if (!h) truong.push(['file', 'File (tối đa 20 MB: PDF, Word, ảnh, ZIP, RAR...)', 'file']);
        khung.replaceChildren(el('h2', {}, h ? 'Sửa công văn ' + h.soVB : 'Thêm công văn'), bieuMau(truong, function (moi) {
          var xong = function () { bao('Đã lưu công văn.'); veHoSo(maDA, hop, oTim.value); };
          if (h) { moi.id = h.id; return goi('suaHoSo', moi).then(xong); }
          var file = moi.file;
          delete moi.file;
          if (!file) return Promise.reject(new Error('Chưa chọn file công văn.'));
          return thuNho(file).then(function (f) {
            if (f.size > MAX_FILE) throw new Error(f.name + ' quá 20 MB, không tải qua web được.');
            return docBase64(f).then(function (b) {
              Object.assign(moi, { maDA: maDA, hangMuc: 'CHG', tenFile: f.name, mime: f.type, duLieu: b });
              return goi('taiLen', moi).then(xong);
            });
          });
        }), el('p', {}, el('button', { onclick: function () { khung.replaceChildren(); } }, 'Đóng')));
        khung.scrollIntoView({ block: 'nearest' });
      }

      /* ----- File dưới từng công việc ----- */

      function taiFileViec(idViec, loai, files) {
        var i = 0;
        (function tiep() {
          if (i >= files.length) { bao('Đã lưu ' + files.length + ' file.'); veHoSo(maDA, hop, oTim.value); return; }
          bao('Đang tải lên ' + (i + 1) + '/' + files.length + '...');
          thuNho(files[i]).then(function (f) {
            if (f.size > MAX_FILE) throw new Error(f.name + ' quá 20 MB, không tải qua web được.');
            return docBase64(f).then(function (b) {
              return goi('taiLen', { maDA: maDA, loai: loai, hangMuc: 'CHG', ten: f.name, lienKet: idViec, tenFile: f.name, mime: f.type, duLieu: b });
            });
          }).then(function () { i++; tiep(); }).catch(function (err) {
            bao((i ? 'Đã lưu ' + i + ' file, còn lại chưa lưu. ' : '') + err.message, true);
            if (i) veHoSo(maDA, hop, oTim.value);
          });
        })();
      }

      function mo(h, xem) {
        hop.xemViec.appendChild(xemFile);
        xemFile.replaceChildren();
        moFile(h, xemFile, xem);
      }

      function nhomFile(idViec, loai, nhan, nhanNut) {
        var dong = kq.hoSo.filter(function (h) { return h.loai === loai && h.lienKet === idViec; }).map(function (h) {
          var cac = [tenKemLoai(h.tenFile), el('small', {}, h.tenNguoiTai + ', ' + ngayVN(h.ngayTai))];
          if (loaiXem(h.tenFile)) cac.push(el('button', { onclick: function () { mo(h, true); } }, 'Xem'));
          cac.push(el('button', { onclick: function () { mo(h); } }, 'Tải'));
          if (h.ghiChu) cac.splice(2, 0, el('small', {}, '- ' + h.ghiChu));
          if (q.quyenDA === 'sua') cac.push(
            el('button', { onclick: function () { hop.xemViec.appendChild(khung); formSua(h); } }, 'Sửa'),
            el('button', { onclick: function () { doiTT(h, 'huy', 'Hủy "' + h.tenFile + '"?'); } }, 'Hủy'));
          var nut = cac.filter(function (x) { return x.tagName === 'BUTTON'; });
          return el('div', { className: 'dongFile' }, cac.filter(function (x) { return x.tagName !== 'BUTTON'; })
            .concat(el('span', { className: 'nhomNut' }, nut)));
        });
        var dau = [el('strong', {}, nhan + (dong.length ? ' (' + dong.length + ')' : ''))];
        if (q.quyenDA === 'sua') {
          var oFile = el('input', { type: 'file', multiple: true, hidden: true });
          oFile.addEventListener('change', function () { taiFileViec(idViec, loai, Array.prototype.slice.call(oFile.files)); });
          dau.push(el('button', { onclick: function () { oFile.click(); } }, nhanNut), oFile);
        }
        return el('div', { className: 'hopFile ' + loai }, [el('div', { className: 'dongFile dau' }, dau)].concat(dong));
      }

      Object.keys(hop.oViec || {}).forEach(function (id) {
        hop.oViec[id].replaceChildren(el('div', { className: 'haiCot' }, [
          nhomFile(id, 'GV', 'Tài liệu liên quan', 'Thêm tài liệu'),
          nhomFile(id, 'KQ', 'File kết quả', 'Tải kết quả lên')]));
      });
    }).catch(baoLoi);
  }

  /* ----- Hợp đồng, thanh toán ----- */

  var moSanTC = false; // bấm từ menu Tài chính thì mở sẵn mục này

  function tien(n) { return n === '' || n === null || n === undefined ? '' : Number(n).toLocaleString('vi-VN'); }
  function theSo(so, nhan, lop) { return el('div', { className: 'the ' + lop }, [el('b', {}, so), el('span', {}, nhan)]); }

  var TEN_MUC = { HD: 'Hợp đồng', PL: 'Phụ lục', BL: 'Bảo lãnh', NT: 'Đợt nghiệm thu', DN: 'Đề nghị thanh toán', TV: 'Khoản tiền về', QT: 'Quyết toán' };
  var NHAN_SO = { HD: 'Số hợp đồng', PL: 'Số phụ lục', BL: 'Số, loại bảo lãnh', NT: 'Đợt', DN: 'Số đề nghị', TV: 'Số chứng từ (nếu có)', QT: 'Đợt (nếu có)' };
  var NHAN_TIEN = { HD: 'Giá trị trước VAT (đồng)', PL: 'Giá trị tăng, giảm (-) trước VAT', BL: 'Giá trị bảo lãnh (đồng)',
    NT: 'Giá trị nghiệm thu, gồm VAT', DN: 'Giá trị đề nghị, gồm VAT', TV: 'Tiền về (để trống = theo hồ sơ)', QT: 'Giá trị quyết toán, gồm VAT' };
  var TEN_LOAI_TIEN = { TU: 'Tạm ứng', DOT: 'Thanh toán đợt', QT: 'Quyết toán', KHAC: 'Khác' };

  function pt(x) { return x === '' || x === null || x === undefined ? '' : String(x).replace('.', ',') + '%'; }

  /** Bảng tổng hợp theo 4 nhóm: hợp đồng, tạm ứng, nghiệm thu, thanh toán - quyết toán. */
  function bangTongHop(t) {
    function nhom(ten, dong) {
      return el('div', { className: 'nhomSo' }, [el('h3', {}, ten), el('dl', {}, dong.reduce(function (ds, d) {
        return ds.concat(el('dt', {}, d[0]), el('dd', { className: d[2] || '' }, d[1]));
      }, []))]);
    }
    return el('div', { className: 'tongHop' }, [
      nhom('1. Hợp đồng và phụ lục', [
        ['Giá trị hợp đồng', tien(t.giaTriGoc)],
        ['Phụ lục bổ sung', tien(t.boSung)],
        ['Tổng giá trị', tien(t.giaTriHD), 'chinh']]),
      nhom('2. Tạm ứng', [
        ['Tỷ lệ tạm ứng', pt(t.tyLeTU)],
        ['Giá trị theo hợp đồng', tien(t.tamUngHD)],
        ['Đã về tài khoản', tien(t.tamUngDaNhan)],
        ['Lũy kế đã khấu trừ', tien(t.khauTru)],
        ['Còn chưa khấu trừ', tien(t.tamUngConLai), 'chinh']]),
      nhom('3. Lũy kế nghiệm thu', [
        ['Giá trị nghiệm thu' + (t.tyLeNT === null ? '' : ' (' + pt(t.tyLeNT) + ')'), tien(t.nghiemThu), 'chinh'],
        ['Được thanh toán theo tỷ lệ', tien(t.duocTT)],
        ['Giữ lại chờ quyết toán', tien(t.giuLai)],
        ['Khấu trừ tạm ứng', tien(t.khauTru)],
        ['Còn được thanh toán các đợt', tien(t.conLaiCacDot)]]),
      nhom('4. Thanh toán, quyết toán', [
        ['Lũy kế tiền đã về', tien(t.daThu), 'chinh'],
        [t.conPhaiThu < 0 ? 'Đã về vượt hồ sơ các đợt' : 'Đến hạn chưa về', tien(Math.abs(t.conPhaiThu)), t.conPhaiThu > 0 ? 'tre' : ''],
        ['Quyết toán (' + t.loaiQT.toLowerCase() + ')', tien(t.quyetToan)],
        ['Còn lại dự kiến được nhận', tien(t.conLaiHD), 'chinh']])
    ]);
  }

  /** Mục thu gọn "Hợp đồng - Thanh toán" của một dự án. */
  function taoMucTC(maDA) {
    var lan = lanVe;
    var dem = el('span', { className: 'dem' });
    var tieuDe = el('h2', { tabIndex: 0, title: 'Bấm để mở hoặc thu gọn' }, ['Hợp đồng - Thanh toán', dem]);
    tieuDe.setAttribute('role', 'button');
    var than = el('div', {}, el('p', {}, 'Đang tải...'));
    var muc = el('section', { className: 'muc muc-TC gapDuoc' }, [tieuDe, than]);
    muc.mo = function (mo) {
      muc.classList.toggle('thuGon', !mo);
      tieuDe.setAttribute('aria-expanded', String(mo));
    };
    function dao() { muc.mo(muc.classList.contains('thuGon')); }
    tieuDe.addEventListener('click', dao);
    tieuDe.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); dao(); } });
    muc.mo(moSanTC);
    moSanTC = false;

    var khung = el('div');
    var xemFile = el('div');

    function tai() {
      return goi('dsTaiChinh', { maDA: maDA }).then(function (kq) {
        if (lan === lanVe) veRa(kq);
      }).catch(function (err) { than.replaceChildren(el('p', { className: 'tre' }, err.message)); });
    }

    function veRa(kq) {
      var sua = kq.duAn.quyen.quyenTC === 'sua';
      var t = kq.tong;
      dem.textContent = kq.muc.length;
      var navDem = document.querySelector('.dieuHuong button.muc-TC .dem');
      if (navDem) navDem.textContent = kq.muc.length;

      var dsDot = kq.muc.filter(function (x) { return x.muc === 'NT'; }).sort(function (a, b) { return a.ngay.localeCompare(b.ngay); });
      var hd = kq.muc.filter(function (x) { return x.muc === 'HD'; })[0];

      function form(loai, r) {
        var cu = function (c) { return r && r[c] !== '' ? String(r[c]) : ''; };
        var soTien = function (c) { return r && r[c] !== '' ? tien(r[c]) : ''; };
        var truong = [];
        if (loai === 'TV') {
          truong.push(['loaiTien', 'Loại tiền', Object.keys(TEN_LOAI_TIEN).map(function (k) { return [k, TEN_LOAI_TIEN[k]]; }), cu('loaiTien') || 'DOT'],
            ['dot', 'Của đợt (khi thanh toán đợt)', [['', '-']].concat(dsDot.map(function (x) {
              return [x.id, x.so + ' - còn thiếu ' + tien(t.dot[x.id].conThieu)];
            })), cu('dot')]);
        }
        if (loai === 'QT') truong.push(['duKien', 'Loại số liệu', [['x', 'Dự kiến'], ['', 'Chính thức']], r ? r.duKien : 'x']);
        truong.push(['so', NHAN_SO[loai], 'text', cu('so')], ['ngay', 'Ngày', 'date', cu('ngay')], ['giaTri', NHAN_TIEN[loai], 'text', soTien('giaTri')]);
        if (loai === 'HD' || loai === 'PL') truong.push(['vat', 'VAT (%)', 'text', cu('vat')]);
        if (loai === 'HD') truong.push(['tamUng', 'Tỷ lệ tạm ứng (%)', 'text', cu('tamUng')],
          ['giaTriTU', 'Giá trị tạm ứng (trống = tự tính)', 'text', soTien('giaTriTU')], ['giuLai', 'Tỷ lệ giữ lại (%)', 'text', cu('giuLai')]);
        if (loai === 'NT') {
          var macDinhTT = 100 - (hd ? Number(hd.giuLai) || 0 : 0);
          truong.push(['tyLeTT', 'Tỷ lệ thanh toán (%), trống = ' + pt(macDinhTT), 'text', cu('tyLeTT')],
            ['tyLeKT', 'Tỷ lệ khấu trừ tạm ứng (%), trống = ' + pt(t.tyLeTU), 'text', cu('tyLeKT')],
            ['thuHoi', 'Số khấu trừ nhập tay (trống = tự tính)', 'text', soTien('thuHoi')]);
        }
        if (loai === 'BL') truong.push(['han', 'Hạn bảo lãnh', 'date', cu('han')]);
        truong.push(['ghiChu', 'Ghi chú', 'text', cu('ghiChu')]);
        khung.replaceChildren(el('h2', {}, (r ? 'Sửa ' : 'Thêm ') + TEN_MUC[loai].toLowerCase()), bieuMau(truong, function (moi) {
          Object.assign(moi, { maDA: maDA, muc: loai, id: r && r.id });
          return goi('luuTaiChinh', moi).then(function () { bao('Đã lưu.'); khung.replaceChildren(); return tai(); });
        }), el('p', {}, el('button', { onclick: function () { khung.replaceChildren(); } }, 'Đóng')));
        khung.scrollIntoView({ block: 'nearest' });
      }

      function huy(r) {
        if (!window.confirm('Hủy mục này (' + [r.so, ngayVN(r.ngay), tien(r.giaTri)].filter(Boolean).join(', ') + ')?')) return;
        goi('luuTaiChinh', { maDA: maDA, id: r.id, huy: true }).then(function () { bao('Đã hủy.'); return tai(); }).catch(baoLoi);
      }

      function taiFile(idMuc, files) {
        var i = 0;
        (function tiep() {
          if (i >= files.length) { bao('Đã lưu ' + files.length + ' file.'); tai(); return; }
          bao('Đang tải lên ' + (i + 1) + '/' + files.length + '...');
          thuNho(files[i]).then(function (f) {
            if (f.size > MAX_FILE) throw new Error(f.name + ' quá 20 MB, không tải qua web được.');
            return docBase64(f).then(function (b) {
              return goi('taiLen', { maDA: maDA, loai: 'TCF', hangMuc: 'CHG', ten: f.name, lienKet: idMuc, tenFile: f.name, mime: f.type, duLieu: b });
            });
          }).then(function () { i++; tiep(); }).catch(function (err) {
            bao((i ? 'Đã lưu ' + i + ' file, còn lại chưa lưu. ' : '') + err.message, true);
            if (i) tai();
          });
        })();
      }

      function oFileCua(r, noiXem) {
        var ds = kq.file.filter(function (f) { return f.lienKet === r.id; }).map(function (f) {
          function mo(xem) { noiXem.appendChild(xemFile); xemFile.replaceChildren(); moFile(f, xemFile, xem); }
          var nut = [];
          if (loaiXem(f.tenFile)) nut.push(el('button', { onclick: function () { mo(true); } }, 'Xem'));
          nut.push(el('button', { onclick: function () { mo(); } }, 'Tải'));
          if (sua) nut.push(el('button', { onclick: function () {
            if (!window.confirm('Hủy "' + f.tenFile + '"?')) return;
            goi('doiTrangThai', { id: f.id, trangThai: 'huy' }).then(tai).catch(baoLoi);
          } }, 'Hủy'));
          return el('div', { className: 'dongFile' }, [tenKemLoai(f.tenFile), el('span', { className: 'nhomNut' }, nut)]);
        });
        if (sua) {
          var chon = el('input', { type: 'file', multiple: true, hidden: true });
          chon.addEventListener('change', function () { taiFile(r.id, Array.prototype.slice.call(chon.files)); });
          ds.push(el('button', { className: 'themFile', onclick: function () { chon.click(); } }, '+ File'), chon);
        }
        return el('div', { className: 'oFile' }, ds);
      }

      var nhac = t.baoLanh.map(function (b) {
        return el('p', { className: 'tre' }, 'Bảo lãnh ' + b.so + (b.hetHan ? ' đã hết hạn ngày ' : ' sắp hết hạn ngày ') + ngayVN(b.han));
      });

      function nutSua(r, noi) {
        return el('span', { className: 'nhomNut' }, [
          el('button', { onclick: function () { noi.appendChild(khung); form(r.muc, r); } }, 'Sửa'),
          el('button', { onclick: function () { huy(r); } }, 'Hủy')]);
      }
      function kemGhiChu(chinh, r) { return el('div', {}, [chinh, r.ghiChu ? el('small', {}, r.ghiChu) : '']); }

      /** Một nhóm: tiêu đề, bảng, nút thêm. dong(r) trả các ô dữ liệu; tong là dòng cộng (nếu có). */
      function nhomBang(ten, loaiMuc, cot, dong, them, tong) {
        var noi = el('div');
        var ds = kq.muc.filter(function (r) { return loaiMuc.indexOf(r.muc) >= 0; })
          .sort(function (a, b) { return loaiMuc.indexOf(a.muc) - loaiMuc.indexOf(b.muc) || a.ngay.localeCompare(b.ngay); });
        var cacDong = ds.map(function (r) { return dong(r).concat([oFileCua(r, noi)], sua ? [nutSua(r, noi)] : []); });
        if (tong && ds.length > 1) cacDong.push(tong.concat([''], sua ? [''] : []));
        var nutThem = !sua ? [] : them.filter(function (x) { return x[0] !== 'HD' || !hd; }).map(function (x) {
          return el('button', { onclick: function () { noi.appendChild(khung); form(x[0]); } }, x[1]);
        });
        return el('div', {}, [el('h2', {}, ten), bang(cot.concat(['Hồ sơ'], sua ? [''] : []), cacDong), el('p', { className: 'cacNut' }, nutThem), noi]);
      }
      function dam(x) { return el('strong', {}, x); }

      var cacNhom = [
        nhomBang('Hợp đồng, phụ lục, bảo lãnh', ['HD', 'PL', 'BL'], ['Loại', 'Số', 'Ngày', 'Giá trị', 'VAT', 'Gồm VAT', 'Tạm ứng / giữ lại', 'Hạn bảo lãnh'],
          function (r) {
            return [TEN_MUC[r.muc], kemGhiChu(dam(r.so), r), ngayVN(r.ngay), tien(r.giaTri), r.muc === 'BL' ? '' : pt(r.vat),
              r.muc === 'BL' ? '' : tien(Math.round(r.giaTri * (1 + (Number(r.vat) || 0) / 100))),
              r.muc === 'HD' ? [pt(r.tamUng), pt(r.giuLai)].join(' / ') : '', ngayVN(r.han)];
          }, [['HD', 'Thêm hợp đồng'], ['PL', 'Thêm phụ lục'], ['BL', 'Thêm bảo lãnh']]),
        nhomBang('Nghiệm thu, thanh toán từng đợt', ['NT'],
          ['Đợt', 'Ngày', 'Giá trị nghiệm thu', 'Tỷ lệ TT', 'Được thanh toán', 'Giữ lại', 'Tỷ lệ khấu trừ', 'Khấu trừ tạm ứng', 'Còn được TT đợt này', 'Tiền đã về', 'Còn thiếu'],
          function (r) {
            var d = t.dot[r.id];
            return [kemGhiChu(dam(r.so), r), ngayVN(r.ngay), tien(r.giaTri), pt(d.tyLeTT), tien(d.duocTT), tien(d.giuLai),
              d.nhapTay ? 'nhập tay' : pt(d.tyLeKT), tien(d.khauTru), dam(tien(d.conLai)), tien(d.daVe),
              el('span', { className: d.conThieu > 0 ? 'tre' : '' }, tien(d.conThieu))];
          }, [['NT', 'Thêm đợt nghiệm thu']],
          [dam('Lũy kế'), '', dam(tien(t.nghiemThu)), '', dam(tien(t.duocTT)), dam(tien(t.giuLai)), '', dam(tien(t.khauTru)), dam(tien(t.conLaiCacDot)),
            dam(tien(dsDot.reduce(function (c, x) { return c + t.dot[x.id].daVe; }, 0))),
            dam(tien(dsDot.reduce(function (c, x) { return c + t.dot[x.id].conThieu; }, 0)))]),
        nhomBang('Tiền thực về tài khoản', ['TV'], ['Loại tiền', 'Của đợt', 'Số chứng từ', 'Ngày', 'Số tiền'],
          function (r) {
            var x = dsDot.filter(function (n) { return n.id === r.dot; })[0];
            return [TEN_LOAI_TIEN[r.loaiTien] || 'Khác', x ? x.so : '', kemGhiChu(r.so, r), ngayVN(r.ngay), tien(r.giaTri)];
          }, [['TV', 'Thêm khoản tiền về']], [dam('Lũy kế'), '', '', '', dam(tien(t.daThu))]),
        nhomBang('Quyết toán', ['QT'], ['Đợt', 'Ngày', 'Loại số liệu', 'Giá trị (gồm VAT)'],
          function (r) { return [kemGhiChu(dam(r.so), r), ngayVN(r.ngay), r.duKien === 'x' ? 'Dự kiến' : 'Chính thức', tien(r.giaTri)]; },
          [['QT', 'Thêm quyết toán']])
      ];
      // Dữ liệu "đề nghị thanh toán" nhập ở bản trước (nếu có) vẫn xem được.
      if (kq.muc.some(function (r) { return r.muc === 'DN'; })) {
        cacNhom.push(nhomBang('Đề nghị thanh toán (bản cũ)', ['DN'], ['Số', 'Ngày', 'Giá trị'],
          function (r) { return [kemGhiChu(dam(r.so), r), ngayVN(r.ngay), tien(r.giaTri)]; }, []));
      }

      khung.replaceChildren();
      than.replaceChildren.apply(than, [bangTongHop(t)].concat(nhac, cacNhom));
    }

    tai();
    return muc;
  }

  function manTaiChinh() {
    var lan = ++lanVe;
    ve([el('p', {}, 'Đang tải...')]);
    goi('tongHopTC').then(function (ds) {
      if (lan !== lanVe) return;
      var tong = function (c) { return ds.reduce(function (s, d) { return s + d[c]; }, 0); };
      var dong = ds.map(function (d) {
        return [
          // Chỉ được xem tổng hợp mà không có quyền dự án thì không mở chi tiết.
          d.moDuoc === false ? el('span', {}, d.maDA + ' - ' + d.ten) : el('button', { className: 'lienKet', onclick: function () {
            moSanTC = true;
            (d.quyenDA === 'khong' ? manHoSo : manCongViec)(d.maDA);
          } }, d.maDA + ' - ' + d.ten),
          tien(d.giaTriHD), tien(d.muaHang), tien(d.tamUngConLai), tien(d.nghiemThu), d.tyLeNT === null ? '' : tienDo(d.tyLeNT), tien(d.giuLai), tien(d.daThu),
          el('span', { className: d.conPhaiThu > 0 ? 'tre' : '' }, tien(d.conPhaiThu)),
          el('div', {}, [tien(d.quyetToan), el('small', {}, d.loaiQT)]), tien(d.conLaiHD),
          el('div', {}, d.baoLanh.map(function (b) { return el('div', { className: 'tre' }, b.so + ': ' + ngayVN(b.han) + (b.hetHan ? ' (hết hạn)' : '')); }))
        ];
      });
      if (ds.length > 1) {
        var dam = function (c) { return el('strong', {}, tien(tong(c))); };
        dong.push([el('strong', {}, 'Tổng cộng'), dam('giaTriHD'), dam('muaHang'), dam('tamUngConLai'), dam('nghiemThu'), '', dam('giuLai'), dam('daThu'),
          dam('conPhaiThu'), dam('quyetToan'), dam('conLaiHD'), '']);
      }
      ve([
        el('h1', {}, 'Tài chính'),
        el('div', { className: 'cacThe' }, [
          theSo(tien(tong('giaTriHD')), 'Giá trị hợp đồng (gồm VAT)', 'xanh'), theSo(tien(tong('nghiemThu')), 'Lũy kế nghiệm thu', 'xanh'),
          theSo(tien(tong('daThu')), 'Tiền đã về', 'la'), theSo(tien(tong('conLaiHD')), 'Còn lại dự kiến được nhận', 'cam')
        ]),
        el('p', {}, 'Đơn vị: đồng. Bấm tên dự án để xem và nhập chi tiết. Bảo lãnh được nhắc trước 30 ngày.'),
        el('div', { className: 'bangTC' }, bang(['Dự án', 'Giá trị HĐ', 'Mua hàng', 'Tạm ứng chưa khấu trừ', 'Lũy kế nghiệm thu', '% nghiệm thu', 'Giữ lại', 'Tiền đã về', 'Đến hạn chưa về', 'Quyết toán', 'Còn lại dự kiến', 'Bảo lãnh sắp hết hạn'], dong))
      ]);
    }).catch(baoLoi);
  }

  /* ----- Mua hàng ----- */

  function lopGiao(t) { return t === 'Trễ giao' ? 'tre' : t === 'Đã giao' ? 'xong' : ''; }
  function oGiao(o) {
    return el('div', {}, [el('span', { className: lopGiao(o.tinhTrang) }, o.tinhTrang),
      el('small', {}, o.ngayGiao ? ngayVN(o.ngayGiao) : o.hanGiao ? 'hạn ' + ngayVN(o.hanGiao) : '')]);
  }

  /** Mục thu gọn "Vật tư, thiết bị" trong dự án: các phần đơn hàng đã chia cho dự án. */
  function taoMucMua(maDA) {
    var lan = lanVe;
    var dem = el('span', { className: 'dem' });
    var tieuDe = el('h2', { tabIndex: 0, title: 'Bấm để mở hoặc thu gọn' }, ['Vật tư, thiết bị', dem]);
    tieuDe.setAttribute('role', 'button');
    var than = el('div', {}, el('p', {}, 'Đang tải...'));
    var muc = el('section', { className: 'muc muc-Mua gapDuoc' }, [tieuDe, than]);
    muc.mo = function (mo) {
      muc.classList.toggle('thuGon', !mo);
      tieuDe.setAttribute('aria-expanded', String(mo));
    };
    function dao() { muc.mo(muc.classList.contains('thuGon')); }
    tieuDe.addEventListener('click', dao);
    tieuDe.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); dao(); } });
    muc.mo(false);

    goi('vatTuDA', { maDA: maDA }).then(function (kq) {
      if (lan !== lanVe) return;
      dem.textContent = kq.dong.length;
      var navDem = document.querySelector('.dieuHuong button.muc-Mua .dem');
      if (navDem) navDem.textContent = kq.dong.length;
      var cot = ['Số đơn', 'Ngày', 'Nhà cung cấp', 'Nội dung', 'Giao hàng'].concat(kq.coGia ? ['Giá trị cho dự án'] : []);
      var dong = kq.dong.sort(function (a, b) { return a.ngay.localeCompare(b.ngay); }).map(function (r) {
        return [el('strong', {}, r.so), ngayVN(r.ngay), r.ncc,
          el('div', {}, [r.noiDung, el('small', {}, r.ghiChu)]), oGiao(r)].concat(kq.coGia ? [tien(r.giaTri)] : []);
      });
      if (kq.coGia && dong.length > 1) {
        dong.push([el('strong', {}, 'Tổng cộng'), '', '', '', '', el('strong', {}, tien(kq.dong.reduce(function (c, r) { return c + r.giaTri; }, 0)))]);
      }
      than.replaceChildren(bang(cot, dong), toi.coMua
        ? el('p', { className: 'cacNut' }, el('button', { onclick: function () { manMuaHang(maDA); } }, 'Mở trang Mua hàng')) : '');
    }).catch(function (err) { than.replaceChildren(el('p', { className: 'tre' }, err.message)); });
    return muc;
  }

  var LOAI_TL_MUA = { HD: 'Hợp đồng', BG: 'Báo giá', XN: 'Xác nhận đặt hàng', CO: 'CO, CQ', CQ: 'CO, CQ', KHAC: 'Tài liệu khác' };

  function manMuaHang(locDA) {
    var lan = ++lanVe;
    var oTim = el('input', { type: 'search', placeholder: 'Tìm số đơn, nhà cung cấp, nội dung...' });
    var oLoc = el('select');
    var oNCC = el('select');
    var khung = el('div');
    var than = el('div', {}, el('p', {}, 'Đang tải...'));
    var xemFile = el('div');
    var kq;
    ve([el('h1', {}, 'Mua hàng'), than]);

    function tai() {
      return goi('dsMuaHang').then(function (moi) {
        if (lan !== lanVe) return;
        if (!kq) {
          [['', 'Tất cả dự án'], ['_chung', 'Còn phần dùng chung']].concat(moi.duAn.map(function (d) { return [d.maDA, d.maDA + ' - ' + d.ten]; }))
            .forEach(function (x) { oLoc.appendChild(el('option', { value: x[0] }, x[1])); });
          if (typeof locDA === 'string') oLoc.value = locDA;
        }
        kq = moi;
        veNCC();
        veRa();
      }).catch(baoLoi);
    }

    /** Danh sách nhà cung cấp lấy từ các đơn hiện có; không phân biệt hoa thường, khoảng trắng thừa. */
    function khoaNCC(t) { return String(t).trim().replace(/\s+/g, ' ').toLowerCase(); }
    function veNCC() {
      var cu = oNCC.value;
      var ten = {};
      kq.don.forEach(function (o) { ten[khoaNCC(o.ncc)] = o.ncc; });
      oNCC.replaceChildren.apply(oNCC, [el('option', { value: '' }, 'Tất cả nhà cung cấp')].concat(
        Object.keys(ten).sort(function (a, b) { return a.localeCompare(b, 'vi'); })
          .map(function (k) { return el('option', { value: k }, ten[k]); })));
      oNCC.value = ten[cu] ? cu : '';
    }

    function moForm(tieu, truong, khiLuu) {
      khung.replaceChildren(el('h2', {}, tieu), bieuMau(truong, function (d) {
        // lỗi ném ra ngay (file quá lớn, chưa chọn file) cũng phải báo và mở lại nút Lưu
        return new Promise(function (xong) { xong(khiLuu(d)); }).then(function (loiFile) {
          if (typeof loiFile === 'string' && loiFile) bao(loiFile, true); else bao('Đã lưu.');
          khung.replaceChildren(); return tai();
        });
      }), el('p', {}, el('button', { onclick: function () { khung.replaceChildren(); } }, 'Đóng')));
      khung.scrollIntoView({ block: 'nearest' });
    }

    function formDon(o) {
      var cu = function (c) { return o ? o[c] : ''; };
      moForm(o ? 'Sửa đơn hàng' : 'Thêm đơn hàng', [
        ['so', 'Số đơn hàng / hợp đồng', 'text', cu('so')],
        ['ngay', 'Ngày đặt', 'date', cu('ngay')],
        ['ncc', 'Nhà cung cấp', 'text', cu('ncc')],
        ['noiDung', 'Nội dung vật tư, thiết bị', 'text', cu('noiDung')],
        ['giaTri', 'Giá trị đơn, gồm VAT (đồng)', 'text', o ? tien(o.giaTri) : ''],
        ['hanGiao', 'Hạn giao', 'date', cu('hanGiao')],
        ['ngayGiao', 'Ngày giao đủ (trống = chưa giao)', 'date', cu('ngayGiao')],
        ['ghiChu', 'Ghi chú', 'text', cu('ghiChu')]
      ].concat(truongFile()), function (d) {
        var ds = layFile(d);
        d.id = o && o.id;
        return goi('luuDonHang', d).then(function (don) { return taiFile(don.id, ds); });
      });
    }

    function truongFile() {
      // CO và CQ chung một ô (lưu loại CO); giữ mã CQ để hiện nhãn file đã tải trước đây.
      return Object.keys(LOAI_TL_MUA).filter(function (k) { return k !== 'CQ'; }).map(function (k) { return ['tl_' + k, LOAI_TL_MUA[k] + ' (nếu có)', 'files']; });
    }
    /** Tách file đã chọn khỏi dữ liệu biểu mẫu; chặn file quá lớn trước khi lưu đơn. */
    function layFile(d) {
      var ds = [];
      Object.keys(LOAI_TL_MUA).forEach(function (k) {
        (d['tl_' + k] || []).forEach(function (f) {
          if (f.size > MAX_FILE && !/^image\//.test(f.type)) throw new Error(f.name + ' quá 20 MB, không tải qua web được.');
          ds.push({ loai: k, file: f });
        });
        delete d['tl_' + k];
      });
      return ds;
    }
    function formFile(o) {
      moForm('Thêm tài liệu - đơn ' + o.so, truongFile(), function (d) {
        var ds = layFile(d);
        if (!ds.length) throw new Error('Chưa chọn file.');
        return taiFile(o.id, ds);
      });
    }

    function formChia(o, x) {
      moForm((x ? 'Sửa phần chia' : 'Chia cho dự án') + ' - đơn ' + o.so + ' (còn ' + tien(o.conLai + (x ? x.giaTri : 0)) + ')', [
        ['maDA', 'Dự án', kq.duAn.map(function (d) { return [d.maDA, d.maDA + ' - ' + d.ten]; }), x && x.maDA],
        ['giaTri', 'Giá trị hoặc %, trống = phần còn lại', 'text', x ? tien(x.giaTri) : ''],
        ['ngay', 'Ngày xuất (trống = hôm nay)', 'date', x && x.ngay],
        ['ghiChu', 'Ghi chú (vd: 200 kg)', 'text', x && x.ghiChu]
      ], function (d) { d.donId = o.id; d.id = x && x.id; return goi('luuPhanBo', d); });
    }

    function xoa(hoi, ham, data) {
      if (!window.confirm(hoi)) return;
      goi(ham, data).then(function () { bao('Đã hủy.'); return tai(); }).catch(baoLoi);
    }

    /** Tải lần lượt; trả về thông báo lỗi nếu có. Đơn đã lưu nên không ném lỗi, tránh bấm Lưu lại bị trùng đơn. */
    function taiFile(donId, ds) {
      var i = 0;
      function tiep() {
        if (i >= ds.length) return Promise.resolve('');
        bao('Đang tải lên ' + (i + 1) + '/' + ds.length + '...');
        var x = ds[i];
        return thuNho(x.file).then(function (f) {
          if (f.size > MAX_FILE) throw new Error(f.name + ' quá 20 MB, không tải qua web được.');
          return docBase64(f).then(function (b) { return goi('taiFileMua', { donId: donId, loai: x.loai, tenFile: f.name, mime: f.type, duLieu: b }); });
        }).then(function () { i++; return tiep(); });
      }
      return tiep().catch(function (err) {
        return 'Đơn đã lưu, được ' + i + '/' + ds.length + ' file. Thêm file còn lại bằng nút "+ File". ' + err.message;
      });
    }

    function oHoSo(o) {
      var ds = o.file.map(function (f) {
        function mo(xem) { khung.replaceChildren(xemFile); xemFile.replaceChildren(); moFile(f, xemFile, xem); khung.scrollIntoView({ block: 'nearest' }); }
        return el('div', { className: 'dongFile' }, [el('small', {}, LOAI_TL_MUA[f.loai] || ''), tenKemLoai(f.tenFile), el('span', { className: 'nhomNut' }, [
          loaiXem(f.tenFile) ? el('button', { onclick: function () { mo(true); } }, 'Xem') : '',
          el('button', { onclick: function () { mo(); } }, 'Tải'),
          kq.sua ? el('button', { onclick: function () { xoa('Hủy file "' + f.tenFile + '"?', 'huyFileMua', { id: f.id }); } }, 'Hủy') : ''])]);
      });
      if (kq.sua) ds.push(el('button', { className: 'themFile', onclick: function () { formFile(o); } }, '+ File'));
      return el('div', { className: 'oFile' }, ds);
    }

    function oChia(o) {
      var ds = o.phanBo.map(function (x) {
        return el('div', { className: 'dongChia', title: [ngayVN(x.ngay), x.ghiChu].filter(Boolean).join(' · ') }, [
          el('span', {}, x.maDA + ': ' + tien(x.giaTri)),
          !kq.sua ? '' : el('button', { onclick: function () { formChia(o, x); } }, 'Sửa'),
          !kq.sua ? '' : el('button', { onclick: function () { xoa('Hủy phần chia ' + tien(x.giaTri) + ' cho ' + x.maDA + '?', 'luuPhanBo', { donId: o.id, id: x.id, huy: true }); } }, 'Hủy')]);
      });
      if (kq.sua && o.conLai > 0) ds.push(el('button', { className: 'themFile', onclick: function () { formChia(o); } }, '+ Chia cho dự án'));
      return el('div', {}, ds);
    }

    function veRa() {
      var loc = oLoc.value;
      var tim = oTim.value.trim().toLowerCase();
      var ds = kq.don.filter(function (o) {
        if (oNCC.value && khoaNCC(o.ncc) !== oNCC.value) return false;
        if (loc === '_chung' ? o.conLai <= 0 : loc && !o.phanBo.some(function (x) { return x.maDA === loc; })) return false;
        return !tim || [o.so, o.ncc, o.noiDung, o.ghiChu].join(' ').toLowerCase().indexOf(tim) >= 0;
      }).sort(function (a, b) { return b.ngay.localeCompare(a.ngay); });
      var tong = function (c) { return ds.reduce(function (s, o) { return s + o[c]; }, 0); };
      var dong = ds.map(function (o) {
        return [el('div', {}, [el('strong', {}, o.so), el('small', {}, ngayVN(o.ngay))]), o.ncc,
          el('div', {}, [o.noiDung, el('small', {}, o.ghiChu)]), tien(o.giaTri), oChia(o), tien(o.conLai), oGiao(o), oHoSo(o),
          !kq.sua ? '' : el('span', { className: 'nhomNut doc' }, [
            el('button', { onclick: function () { formDon(o); } }, 'Sửa'),
            el('button', { onclick: function () { xoa('Hủy đơn ' + o.so + ' (' + tien(o.giaTri) + ') và các phần đã chia?', 'luuDonHang', { id: o.id, huy: true }); } }, 'Hủy')])];
      });
      if (ds.length > 1) {
        dong.push([el('strong', {}, 'Tổng cộng'), '', '', el('strong', {}, tien(tong('giaTri'))), el('strong', {}, tien(tong('daChia'))),
          el('strong', {}, tien(tong('conLai'))), '', '', '']);
      }
      var tre = ds.filter(function (o) { return o.tinhTrang === 'Trễ giao'; }).length;
      var laDuAn = loc && loc !== '_chung';
      var cuaDuAn = !laDuAn ? tong('daChia') : ds.reduce(function (s, o) {
        return s + o.phanBo.reduce(function (c, x) { return c + (x.maDA === loc ? x.giaTri : 0); }, 0);
      }, 0);
      than.replaceChildren(
        el('div', { className: 'cacThe' }, [theSo(tien(tong('giaTri')), 'Giá trị đơn hàng (gồm VAT)', 'xanh'), theSo(tien(cuaDuAn), laDuAn ? 'Phần chia cho ' + loc : 'Đã chia cho dự án', 'la'),
          theSo(tien(tong('conLai')), 'Dùng chung, chưa chia', 'cam'), theSo(String(tre), 'Đơn trễ giao', 'xanh')]),
        el('p', { className: 'thanhTim thanhMua' }, [oTim, oNCC, oLoc, kq.sua ? el('button', { className: 'chinh', onclick: function () { formDon(); } }, 'Thêm đơn hàng') : '']),
        khung,
        el('div', { className: 'bangTC bangMua' }, bang(['Số đơn', 'Nhà cung cấp', 'Nội dung', 'Giá trị', 'Chia cho dự án', 'Chưa chia', 'Giao hàng', 'Hồ sơ', ''], dong)));
    }

    oTim.addEventListener('input', function () { veRa(); oTim.focus(); });
    oLoc.addEventListener('change', function () { veRa(); });
    oNCC.addEventListener('change', function () { veRa(); });
    tai();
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

  var QUYEN_MUA = { '': 'Theo vai trò', khong: 'Không được xem', xem: 'Chỉ xem' };
  var QUYEN_TRANG_TC = { '': 'Theo vai trò', khong: 'Không được xem', xem: 'Xem mọi dự án' };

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
          ['vaiTro', 'Vai trò', chonTu(['nhan_vien', 'ke_toan', 'truong_phong', 'giam_doc', 'chu_tich', 'quan_tri']), u && u.vaiTro],
          ['trangThai', 'Trạng thái', chonTu(['hoat_dong', 'khoa']), u && u.trangThai],
          ['quyenMua', 'Trang Mua hàng', Object.keys(QUYEN_MUA).map(function (k) { return [k, QUYEN_MUA[k]]; }), u && u.quyenMua],
          ['quyenTrangTC', 'Trang Tài chính', Object.keys(QUYEN_TRANG_TC).map(function (k) { return [k, QUYEN_TRANG_TC[k]]; }), u && u.quyenTrangTC]
        ], function (moi) {
          moi.themMoi = !u;
          return goi('luuNguoiDung', moi).then(function () { bao('Đã lưu người dùng.'); manNguoiDung(); });
        }));
      }

      var cot = ['Họ tên', 'Gmail', 'Bộ phận', 'Vai trò', 'Trạng thái', 'Mua hàng', 'Tài chính'];
      if (laQuanTri) cot.push('');
      var cac = [el('h1', {}, 'Người dùng'), bang(cot, ds.map(function (u) {
        var h = [u.hoTen, u.email, u.boPhan, NHAN[u.vaiTro] || u.vaiTro, NHAN[u.trangThai] || u.trangThai,
          u.vaiTro === 'quan_tri' ? 'Xem và nhập' : QUYEN_MUA[u.quyenMua || ''],
          u.vaiTro === 'quan_tri' ? 'Xem mọi dự án' : QUYEN_TRANG_TC[u.quyenTrangTC || '']];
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
