/* app_new.js - Quản lý Đảng viên CTCP Cấp nước Tân Hòa */
'use strict';

// ---- HELPERS ----
const $ = id => document.getElementById(id);
const calcTuoiDang = (ngayChinhThuc) => {
  if (!ngayChinhThuc) return '(Dự bị)';
  const [d, m, y] = ngayChinhThuc.split('/').map(Number);
  if (!y) return '';
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--;
  return age > 0 ? age + ' năm' : '< 1 năm';
};
const isProbationary = m => !m.ngay_chinh_thuc || m.ghi_chu.toLowerCase().includes('dự bị') || !m.ngay_chinh_thuc;
const avatarUrl = (name, bg='c62828') => `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=fff&bold=true&size=100`;

// ---- STATE ----
let allMembers = [...DANG_VIEN_DATA];
let currentFilter = 'all';
let filteredMembers = [...allMembers];

// ---- INIT ----
document.addEventListener('DOMContentLoaded', () => {
  $('current-date').textContent = new Date().toLocaleDateString('vi-VN', { weekday:'long', year:'numeric', month:'long', day:'numeric' });
  setupNav();
  setupModal();
  renderDashboard();
  renderMembersTable(allMembers);
  renderBranchCards('KT');
  renderBranchCards('KD');
  renderExecutive();
  setupSearch();
  setupFilters();
  setupMembersSearch();
});

// ---- NAVIGATION ----
function setupNav() {
  document.querySelectorAll('.nav-item[data-target]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const target = link.dataset.target;
      navigateTo(target);
    });
  });
  document.querySelectorAll('.view-all-link').forEach(a => {
    a.addEventListener('click', e => { e.preventDefault(); navigateTo(a.dataset.target); });
  });
  $('sidebarToggle').addEventListener('click', () => {
    document.querySelector('.sidebar').classList.toggle('collapsed');
    document.querySelector('.main-content').classList.toggle('sidebar-collapsed');
  });
}

function navigateTo(target) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.querySelectorAll('.view-section').forEach(v => v.classList.remove('active'));
  const navEl = document.getElementById('nav-' + target.replace('-branch',''));
  if (navEl) navEl.classList.add('active');
  const view = document.getElementById('view-' + target);
  if (view) view.classList.add('active');
  const titles = { dashboard:'Tổng Quan Tình Hình Đảng Viên', members:'Danh Sách Đảng Viên', executive:'Ban Chấp Hành', 'kt-branch':'Chi Bộ Khối Kỹ Thuật', 'kd-branch':'Chi Bộ Khối Kinh Doanh' };
  $('current-page-title').textContent = titles[target] || '';
}

// ---- DASHBOARD ----
function renderDashboard() {
  const kt = allMembers.filter(m => m.chi_bo === 'KT');
  const kd = allMembers.filter(m => m.chi_bo === 'KD');
  const total = allMembers.length;
  const official = allMembers.filter(m => m.ngay_chinh_thuc && !m.ghi_chu.toLowerCase().includes('dự bị')).length;
  const prob = total - official;
  const female = allMembers.filter(m => m.gioi_tinh === 'Nữ').length;
  const male = total - female;

  $('total-members').textContent = total;
  $('official-members').textContent = official;
  $('official-pct').textContent = Math.round(official/total*100) + '% tổng số';
  $('probationary-members').textContent = prob;
  $('probationary-pct').textContent = Math.round(prob/total*100) + '% tổng số';
  $('female-members').textContent = female;
  $('female-pct').textContent = Math.round(female/total*100) + '% tổng số';
  $('male-count').textContent = male;
  $('female-count-box').textContent = female;

  $('nav-kt-count').textContent = kt.length;
  $('nav-kd-count').textContent = kd.length;
  $('kt-count-dash').textContent = kt.length;
  $('kd-count-dash').textContent = kd.length;
  $('kt-bar').style.width = Math.round(kt.length/total*100) + '%';
  $('kd-bar').style.width = Math.round(kd.length/total*100) + '%';

  // Branch hero stats
  const ktOf = kt.filter(m => m.ngay_chinh_thuc && !m.ghi_chu.toLowerCase().includes('dự bị')).length;
  const kdOf = kd.filter(m => m.ngay_chinh_thuc && !m.ghi_chu.toLowerCase().includes('dự bị')).length;
  $('kt-total').textContent = kt.length; $('kt-official').textContent = ktOf; $('kt-prob').textContent = kt.length - ktOf;
  $('kd-total').textContent = kd.length; $('kd-official').textContent = kdOf; $('kd-prob').textContent = kd.length - kdOf;

  // Education chart
  const eduMap = {};
  allMembers.forEach(m => { const e = m.trinh_do_cm.trim() || 'Chưa rõ'; eduMap[e] = (eduMap[e]||0)+1; });
  const sorted = Object.entries(eduMap).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const maxEdu = sorted[0]?.[1] || 1;
  $('education-chart').innerHTML = sorted.map(([k,v]) => `
    <div class="edu-row">
      <span class="edu-label">${k}</span>
      <div class="edu-bar-wrap"><div class="edu-bar" style="width:${Math.round(v/maxEdu*100)}%"></div></div>
      <span class="edu-num">${v}</span>
    </div>`).join('');

  // Chức vụ Đảng - dùng số liệu chính xác từ văn bản BCH
  // (dữ liệu Excel ghi không nhất quán nên hardcode phần BCH)
  const CHUC_VU_STATS = [
    { label: 'Bí thư Đảng ủy',     count: 1,  color: '#b91c1c' },
    { label: 'Phó Bí thư Đảng ủy', count: 1,  color: '#c2410c' },
    { label: 'Đảng ủy viên',        count: 7,  color: '#d97706' },
    { label: 'Bí thư Chi bộ',       count: 2,  color: '#1565c0' },
    { label: 'Phó Bí thư Chi bộ',   count: 2,  color: '#0e7490' },
    { label: 'Chi ủy viên',          count: 6,  color: '#16a34a' },
  ];
  $('position-chart').innerHTML = CHUC_VU_STATS.map(({label, count, color}) => `
    <div class="pos-item">
      <span class="pos-dot" style="background:${color}"></span>
      <span class="pos-name">${label}</span>
      <span class="pos-count">${count}</span>
    </div>`).join('');



  // Recent 5 (newest party date)
  const sorted5 = [...allMembers].filter(m => m.ngay_chinh_thuc).sort((a,b) => {
    const pa = a.ngay_chinh_thuc.split('/').reverse().join('');
    const pb = b.ngay_chinh_thuc.split('/').reverse().join('');
    return pb.localeCompare(pa);
  }).slice(0, 5);
  $('recent-members-body').innerHTML = sorted5.map(m => `
    <tr>
      <td><strong>${m.ho_ten}</strong></td>
      <td><span class="badge badge-${m.chi_bo.toLowerCase()}">${m.chi_bo === 'KT' ? 'Kỹ Thuật' : 'Kinh Doanh'}</span></td>
      <td>${m.chuc_danh || m.chuc_vu_chinh_quyen || '--'}</td>
      <td>${m.ngay_chinh_thuc || '--'}</td>
      <td>${m.chuc_vu_dang || 'Đảng viên'}</td>
    </tr>`).join('');
}

// ---- MEMBERS TABLE ----
function renderMembersTable(members) {
  $('result-count').textContent = members.length;
  $('member-table-body').innerHTML = members.map((m, i) => {
    const isProb = !m.ngay_chinh_thuc || m.ghi_chu.toLowerCase().includes('dự bị');
    const branchLabel = m.chi_bo === 'KT' ? 'Kỹ Thuật' : 'Kinh Doanh';
    const tuoiDang = calcTuoiDang(m.ngay_chinh_thuc);
    return `<tr>
      <td>${i+1}</td>
      <td><strong>${m.ho_ten}</strong></td>
      <td>${m.msnv || '--'}</td>
      <td>${m.gioi_tinh}</td>
      <td>${m.ngay_sinh}</td>
      <td><span class="badge badge-${m.chi_bo.toLowerCase()}">${branchLabel}</span></td>
      <td style="max-width:140px;overflow:hidden;text-overflow:ellipsis">${m.phong_doi || '--'}</td>
      <td style="max-width:140px;overflow:hidden;text-overflow:ellipsis">${m.chuc_danh || m.chuc_vu_chinh_quyen || '--'}</td>
      <td>${m.chuc_vu_dang || 'Đảng viên'}</td>
      <td>${m.trinh_do_cm || '--'}</td>
      <td>${m.ngay_chinh_thuc || (m.ngay_du_bi ? m.ngay_du_bi + ' (DB)' : '--')}</td>
      <td>${tuoiDang}</td>
      <td>${m.so_the_moi || m.so_the_dv || '--'}</td>
      <td><span class="badge ${isProb ? 'badge-prob' : 'badge-official'}">${isProb ? 'Dự bị' : 'Chính thức'}</span></td>
      <td><button class="btn-detail" onclick="openModal(${allMembers.indexOf(m)})"><i class="fa-solid fa-eye"></i> Xem</button></td>
    </tr>`;
  }).join('');
}

// ---- FILTERS ----
function setupFilters() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      applyFilters();
    });
  });
}

function applyFilters() {
  const search = ($('members-search').value || '').toLowerCase();
  filteredMembers = allMembers.filter(m => {
    const matchFilter =
      currentFilter === 'all' ||
      (currentFilter === 'KT' && m.chi_bo === 'KT') ||
      (currentFilter === 'KD' && m.chi_bo === 'KD') ||
      (currentFilter === 'official' && m.ngay_chinh_thuc && !m.ghi_chu.toLowerCase().includes('dự bị')) ||
      (currentFilter === 'probationary' && (!m.ngay_chinh_thuc || m.ghi_chu.toLowerCase().includes('dự bị')));
    const text = `${m.ho_ten} ${m.msnv} ${m.phong_doi} ${m.chuc_danh} ${m.chuc_vu_dang}`.toLowerCase();
    return matchFilter && (!search || text.includes(search));
  });
  renderMembersTable(filteredMembers);
}

function setupMembersSearch() {
  $('members-search').addEventListener('input', applyFilters);
}

function setupSearch() {
  $('global-search').addEventListener('input', e => {
    const q = e.target.value.toLowerCase();
    if (!q) return;
    navigateTo('members');
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('.filter-btn[data-filter="all"]').classList.add('active');
    currentFilter = 'all';
    $('members-search').value = q;
    applyFilters();
  });
}

// ---- BRANCH CARDS ----
function renderBranchCards(branch) {
  const members = allMembers.filter(m => m.chi_bo === branch);
  const containerId = branch.toLowerCase() + '-cards';
  const bgColor = branch === 'KT' ? '1565c0' : 'd97706';
  document.getElementById(containerId).innerHTML = members.map((m, idx) => {
    const isProb = !m.ngay_chinh_thuc || m.ghi_chu.toLowerCase().includes('dự bị');
    const tuoi = calcTuoiDang(m.ngay_chinh_thuc);
    return `<div class="member-card" onclick="openModal(${allMembers.indexOf(m)})">
      <div class="mc-top">
        <img class="mc-avatar" src="${avatarUrl(m.ho_ten, bgColor)}" alt="${m.ho_ten}" loading="lazy">
        <div style="min-width:0">
          <div class="mc-name">${m.ho_ten}</div>
          <div class="mc-msnv">MSNV: ${m.msnv || '--'} · ${m.gioi_tinh}</div>
          <div class="mc-badges">
            <span class="badge ${isProb ? 'badge-prob' : 'badge-official'}">${isProb ? 'Dự bị' : 'Chính thức'}</span>
            ${m.chuc_vu_dang && m.chuc_vu_dang !== 'Đảng viên' ? `<span class="badge" style="background:rgba(198,40,40,.25);color:#ef5350">${m.chuc_vu_dang}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="mc-divider"></div>
      <div class="mc-info">
        <div class="mc-field"><div class="mc-field-label">Ngày sinh</div><div class="mc-field-val">${m.ngay_sinh}</div></div>
        <div class="mc-field"><div class="mc-field-label">Phòng/Đội</div><div class="mc-field-val">${m.phong_doi || '--'}</div></div>
        <div class="mc-field"><div class="mc-field-label">Chức danh</div><div class="mc-field-val">${m.chuc_danh || m.chuc_vu_chinh_quyen || '--'}</div></div>
        <div class="mc-field"><div class="mc-field-label">Tuổi Đảng</div><div class="mc-field-val">${tuoi}</div></div>
        <div class="mc-field"><div class="mc-field-label">Trình độ CM</div><div class="mc-field-val">${m.trinh_do_cm || '--'}</div></div>
        <div class="mc-field"><div class="mc-field-label">Ngày vào Đảng (CT)</div><div class="mc-field-val">${m.ngay_chinh_thuc || '--'}</div></div>
      </div>
    </div>`;
  }).join('');
}

// ---- EXECUTIVE ----
function renderExecutive() {
  // ===== BAN CHẤP HÀNH ĐẢNG ỦY (từ file BCH - danh sách cứng) =====
  const DANG_UY = [
    { ho_ten: 'Trần Thị Ngọc Luyến', ngay_sinh: '19/01/1984', chuc_vu_dang: 'Bí thư Đảng ủy', chuc_vu_chinh_quyen: 'Chủ tịch HĐQT', phong_doi: 'Ban Giám Đốc', ngay_chinh_thuc: '02/09/2009', color: 'b91c1c' },
    { ho_ten: 'Lê Trọng Thuần', ngay_sinh: '11/03/1971', chuc_vu_dang: 'Phó Bí thư Đảng ủy', chuc_vu_chinh_quyen: 'Giám đốc', phong_doi: 'Ban Giám Đốc', ngay_chinh_thuc: '11/03/2010', color: '1565c0' },
    { ho_ten: 'Nguyễn Văn Đảm', ngay_sinh: '10/01/1979', chuc_vu_dang: 'Đảng ủy viên', chuc_vu_chinh_quyen: 'Trưởng phòng TCHC', phong_doi: 'Phòng TCHC', ngay_chinh_thuc: '20/11/2009', color: '0e7490' },
    { ho_ten: 'Nguyễn Ngọc Ánh Hoa', ngay_sinh: '13/02/1973', chuc_vu_dang: 'Đảng ủy viên', chuc_vu_chinh_quyen: 'Phó TP.TCHC, Chủ tịch CĐ', phong_doi: 'Phòng TCHC', ngay_chinh_thuc: '03/02/2008', color: '7c3aed' },
    { ho_ten: 'Nguyễn Trần Lam', ngay_sinh: '07/06/1985', chuc_vu_dang: 'Đảng ủy viên, Bí thư CB Kỹ thuật', chuc_vu_chinh_quyen: 'Phó Giám Đốc Kỹ thuật', phong_doi: 'Ban Giám Đốc', ngay_chinh_thuc: '21/07/2015', color: '1565c0' },
    { ho_ten: 'Nguyễn Minh Sang', ngay_sinh: '10/09/1977', chuc_vu_dang: 'Đảng ủy viên, Bí thư CB Kinh doanh', chuc_vu_chinh_quyen: 'Trưởng phòng Thương vụ', phong_doi: 'Thương vụ', ngay_chinh_thuc: '20/11/2009', color: 'd97706' },
    { ho_ten: 'Lê Trung Thành', ngay_sinh: '16/04/1974', chuc_vu_dang: 'Đảng ủy viên', chuc_vu_chinh_quyen: 'Phó Giám Đốc Kinh doanh', phong_doi: 'Ban Giám Đốc', ngay_chinh_thuc: '30/04/2012', color: '16a34a' },
  ];

  // ===== BAN CHẤP HÀNH CHI BỘ KỸ THUẬT (từ dữ liệu đảng viên) =====
  // Chỉ lấy chức vụ Chi bộ, KHÔNG lấy Đảng ủy thuần túy cấp trên
  const isChiBoLeader = (cvd) => {
    if (!cvd) return false;
    const v = cvd.trim();
    // Nếu có "Bí thư Chi bộ" hoặc "Bí thư CB" thì luôn giữ
    if (v.includes('Bí thư Chi bộ') || v.includes('Bí thư CB')) return true;
    // Nếu chỉ là "Phó Bí thư Đảng ủy" thuần túy → loại
    if (v === 'Phó Bí thư Đảng ủy' || v === 'Phó Bí thư Đảng uỷ') return false;
    // Loại "Đảng ủy viên" thuần túy (không kèm Bí thư)
    if ((v === 'Đảng ủy viên' || v === 'Đảng uỷ viên')) return false;
    // Chỉ lấy vai trò Chi bộ
    return (
      v.includes('Bí thư') ||        // Bắt: "Đảng ủy viên Bí thư", "Bí thư"
      v.toLowerCase().includes('chi ủy') ||
      v.toLowerCase().includes('chi uỷ') ||
      (v.includes('Phó Bí thư') && !v.includes('Đảng'))
    );
  };

  const ktLeaders = allMembers.filter(m => m.chi_bo === 'KT' && isChiBoLeader(m.chuc_vu_dang)
  ).sort((a, b) => {
    const order = ['Bí thư', 'Phó Bí thư', 'Chi ủy', 'Chi uỷ'];
    const rankA = order.findIndex(o => a.chuc_vu_dang.includes(o));
    const rankB = order.findIndex(o => b.chuc_vu_dang.includes(o));
    return (rankA === -1 ? 99 : rankA) - (rankB === -1 ? 99 : rankB);
  });

  // ===== BAN CHẤP HÀNH CHI BỘ KINH DOANH =====
  const kdLeaders = allMembers.filter(m => m.chi_bo === 'KD' && isChiBoLeader(m.chuc_vu_dang)
  ).sort((a, b) => {
    const order = ['Bí thư', 'Phó Bí thư', 'Chi ủy', 'Chi uỷ'];
    const rankA = order.findIndex(o => a.chuc_vu_dang.includes(o));
    const rankB = order.findIndex(o => b.chuc_vu_dang.includes(o));
    return (rankA === -1 ? 99 : rankA) - (rankB === -1 ? 99 : rankB);
  });

  const makeCard = (m, colorOverride) => {
    const color = colorOverride || (m.chi_bo === 'KT' ? '1565c0' : 'd97706');
    const tuoi = calcTuoiDang(m.ngay_chinh_thuc || (m.chi_bo ? m.ngay_chinh_thuc : null));
    return `
    <div class="exec-card" onclick="openModal(${allMembers.indexOf(m)})">
      <img class="exec-avatar" src="${avatarUrl(m.ho_ten, color)}" alt="${m.ho_ten}" loading="lazy">
      <div class="exec-name">${m.ho_ten}</div>
      <div class="exec-pos-party">${m.chuc_vu_dang}</div>
      ${m.chuc_vu_chinh_quyen ? `<div class="exec-pos-gov">${m.chuc_vu_chinh_quyen}</div>` : ''}
      <div class="exec-dept">${m.phong_doi || ''}</div>
      <div class="exec-date">Vào Đảng CT: ${m.ngay_chinh_thuc || '--'} · Tuổi Đảng: ${calcTuoiDang(m.ngay_chinh_thuc)}</div>
    </div>`;
  };

  const makeDangUyCard = (m) => `
    <div class="exec-card exec-card-du">
      <img class="exec-avatar exec-avatar-du" src="${avatarUrl(m.ho_ten, m.color)}" alt="${m.ho_ten}" loading="lazy">
      <div class="exec-name">${m.ho_ten}</div>
      <div class="exec-pos-party">${m.chuc_vu_dang}</div>
      ${m.chuc_vu_chinh_quyen ? `<div class="exec-pos-gov">${m.chuc_vu_chinh_quyen}</div>` : ''}
      <div class="exec-dept">${m.phong_doi || ''}</div>
      <div class="exec-date">Vào Đảng CT: ${m.ngay_chinh_thuc} · Tuổi Đảng: ${calcTuoiDang(m.ngay_chinh_thuc)}</div>
    </div>`;

  $('executive-container').innerHTML = `
    <!-- BAN CHẤP HÀNH ĐẢNG ỦY -->
    <div class="exec-section-full">
      <div class="exec-section-header exec-header-du">
        <div class="exec-header-emblem">☭</div>
        <div>
          <h3>BAN CHẤP HÀNH ĐẢNG ỦY</h3>
          <p>Đại hội Đảng bộ lần V - Nhiệm kỳ 2025–2030</p>
        </div>
        <div class="exec-header-count">${DANG_UY.length} thành viên</div>
      </div>
      <div class="executive-grid exec-grid-du">
        ${DANG_UY.map(makeDangUyCard).join('')}
      </div>
    </div>

    <!-- 2 CHI BỘ SIDE BY SIDE -->
    <div class="exec-two-col">
      <!-- Chi Bộ Kỹ Thuật -->
      <div class="exec-section">
        <div class="exec-section-header exec-header-kt">
          <div class="exec-header-emblem">☭</div>
          <div>
            <h3>BAN CHẤP HÀNH CHI BỘ KỸ THUẬT</h3>
            <p>Nhiệm kỳ 2025–2027</p>
          </div>
          <div class="exec-header-count">${ktLeaders.length} thành viên</div>
        </div>
        <div class="executive-grid">
          ${ktLeaders.map(m => makeCard(m, '1565c0')).join('')}
        </div>
      </div>

      <!-- Chi Bộ Kinh Doanh -->
      <div class="exec-section">
        <div class="exec-section-header exec-header-kd">
          <div class="exec-header-emblem">☭</div>
          <div>
            <h3>BAN CHẤP HÀNH CHI BỘ KINH DOANH</h3>
            <p>Nhiệm kỳ 2025–2027</p>
          </div>
          <div class="exec-header-count">${kdLeaders.length} thành viên</div>
        </div>
        <div class="executive-grid">
          ${kdLeaders.map(m => makeCard(m, 'd97706')).join('')}
        </div>
      </div>
    </div>
  `;
}


// ---- MODAL ----
function setupModal() {
  $('modal-close-btn').addEventListener('click', closeModal);
  $('modal-overlay').addEventListener('click', closeModal);
  document.querySelectorAll('.modal-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.modal-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.modal-tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      document.getElementById('tab-' + tab.dataset.tab).classList.add('active');
    });
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
}

window.openModal = function(idx) {
  const m = allMembers[idx];
  if (!m) return;
  const isProb = !m.ngay_chinh_thuc || m.ghi_chu.toLowerCase().includes('dự bị');
  const bgColor = m.chi_bo === 'KT' ? '1565c0' : 'd97706';

  $('modal-avatar').src = avatarUrl(m.ho_ten, bgColor);
  $('modal-name').textContent = m.ho_ten;
  $('modal-pos').textContent = (m.chuc_vu_dang || 'Đảng viên') + (m.chuc_vu_chinh_quyen ? ' · ' + m.chuc_vu_chinh_quyen : '');
  $('modal-status-badge').style.background = isProb ? '#f59e0b' : '#16a34a';
  $('modal-tags').innerHTML = `
    <span class="badge badge-${m.chi_bo.toLowerCase()}">${m.chi_bo === 'KT' ? 'Chi bộ Kỹ Thuật' : 'Chi bộ Kinh Doanh'}</span>
    <span class="badge ${isProb ? 'badge-prob' : 'badge-official'}">${isProb ? 'Dự bị' : 'Chính thức'}</span>
    ${m.dtn ? '<span class="badge" style="background:rgba(22,163,74,.2);color:#4ade80">ĐTN</span>' : ''}`;

  // Tab Basic
  $('m-msnv').textContent = m.msnv || '--';
  $('m-gender').textContent = m.gioi_tinh || '--';
  $('m-dob').textContent = m.ngay_sinh || '--';
  $('m-noi-sinh').textContent = m.noi_sinh || '--';
  $('m-que-quan').textContent = m.que_quan || '--';
  $('m-dan-toc').textContent = m.dan_toc || '--';
  $('m-ton-giao').textContent = m.ton_giao || '--';
  $('m-loai').textContent = m.loai === 'x' ? 'Gián tiếp' : (m.loai === 'o' ? 'Trực tiếp' : '--');
  $('m-dtn').textContent = m.dtn || 'Không';
  $('m-cccd').textContent = m.cccd || '--';

  // Tab Party
  $('m-chi-bo').textContent = m.ten_chi_bo || '--';
  $('m-phong-doi').textContent = m.phong_doi || '--';
  $('m-du-bi').textContent = m.ngay_du_bi || '--';
  $('m-chinh-thuc').textContent = m.ngay_chinh_thuc || '--';
  $('m-tuoi-dang').textContent = calcTuoiDang(m.ngay_chinh_thuc);
  $('m-chuc-vu-dang').textContent = m.chuc_vu_dang || 'Đảng viên';
  $('m-chuc-vu-cq').textContent = m.chuc_vu_chinh_quyen || '--';
  $('m-the-cu').textContent = m.so_the_dv || '--';
  $('m-the-moi').textContent = m.so_the_moi || '--';
  $('m-ghi-chu').textContent = m.ghi_chu || '--';

  // Tab Education
  $('m-vanhoa').textContent = m.trinh_do_vanhoa || '--';
  $('m-cm').textContent = m.trinh_do_cm || '--';
  $('m-chuyen-nganh').textContent = m.chuyen_nganh || '--';
  $('m-llct').textContent = m.ly_luan_ct || '--';
  $('m-chuc-danh').textContent = m.chuc_danh || '--';

  // Reset tabs
  document.querySelectorAll('.modal-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.modal-tab-content').forEach(c => c.classList.remove('active'));
  document.querySelector('.modal-tab[data-tab="basic"]').classList.add('active');
  $('tab-basic').classList.add('active');

  $('profile-modal').classList.add('open');
};

function closeModal() {
  $('profile-modal').classList.remove('open');
}
