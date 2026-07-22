const API_BASE = '/api';

function showError(elementId, message) {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = message;
    el.style.display = 'block';
  }
}

function hideError(elementId) {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = '';
    el.style.display = 'none';
  }
}

function showSuccess(elementId, message) {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = message;
    el.style.display = 'block';
  }
}

function hideSuccess(elementId) {
  const el = document.getElementById(elementId);
  if (el) {
    el.textContent = '';
    el.style.display = 'none';
  }
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    },
    credentials: 'include'
  });
  return response.json();
}

document.addEventListener('DOMContentLoaded', () => {
  initLogin();
  initHome();
  initAdmin();
  initSettings();
  initLogout();
});

function initLogin() {
  const loginForm = document.getElementById('loginForm');
  if (!loginForm) return;

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError('usernameError');
    hideError('passwordError');
    hideError('formError');

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value.trim();

    if (!username) {
      showError('usernameError', '请输入账号');
      return;
    }
    if (!password) {
      showError('passwordError', '请输入密码');
      return;
    }

    const result = await apiRequest(`${API_BASE}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });

    if (result.code === 0) {
      window.location.href = '/home';
    } else {
      showError('formError', result.message);
    }
  });
}

function initHome() {
  if (!document.getElementById('homeMessage')) return;

  loadHomeMessage();
}

async function loadHomeMessage() {
  const result = await apiRequest(`${API_BASE}/admin/config/home-message`);
  if (result.code === 0) {
    document.getElementById('homeMessage').textContent = result.data.homeMessage;
    document.getElementById('updatedBy').textContent = result.data.updatedBy ? `修改人: ${result.data.updatedBy}` : '';
    document.getElementById('updatedAt').textContent = result.data.updatedAt ? `修改时间: ${result.data.updatedAt}` : '';
  } else {
    document.getElementById('homeMessage').textContent = '加载失败';
  }
}

function initAdmin() {
  const navUsers = document.getElementById('navUsers');
  const navConfig = document.getElementById('navConfig');
  const sectionUsers = document.getElementById('sectionUsers');
  const sectionConfig = document.getElementById('sectionConfig');

  if (navUsers && navConfig) {
    navUsers.addEventListener('click', () => {
      navUsers.classList.add('active');
      navConfig.classList.remove('active');
      sectionUsers.classList.add('active');
      sectionConfig.classList.remove('active');
      loadUsers();
    });

    navConfig.addEventListener('click', () => {
      navConfig.classList.add('active');
      navUsers.classList.remove('active');
      sectionConfig.classList.add('active');
      sectionUsers.classList.remove('active');
      loadConfig();
    });
  }

  initUserManagement();
  initConfigManagement();
}

function initUserManagement() {
  const addUserBtn = document.getElementById('addUserBtn');
  const searchBtn = document.getElementById('searchBtn');

  if (addUserBtn) {
    addUserBtn.addEventListener('click', () => {
      showAddUserModal();
    });
  }

  if (searchBtn) {
    searchBtn.addEventListener('click', () => {
      loadUsers();
    });
  }

  document.getElementById('searchUsername')?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loadUsers();
  });

  loadUsers();
}

let currentPage = 1;

async function loadUsers() {
  const username = document.getElementById('searchUsername')?.value || '';
  const role = document.getElementById('filterRole')?.value || '';
  const status = document.getElementById('filterStatus')?.value || '';

  const result = await apiRequest(`${API_BASE}/admin/users?username=${encodeURIComponent(username)}&role=${role}&status=${status}&pageNum=${currentPage}&pageSize=10`);

  if (result.code === 0) {
    renderUserTable(result.data.list);
    renderPagination(result.data);
  } else {
    document.getElementById('userTableBody').innerHTML = '<tr><td colspan="7" class="loading">加载失败</td></tr>';
  }
}

function renderUserTable(users) {
  const tbody = document.getElementById('userTableBody');
  if (!tbody) return;

  if (users.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="loading">暂无数据</td></tr>';
    return;
  }

  tbody.innerHTML = users.map(user => `
    <tr>
      <td>${user.id}</td>
      <td>${user.username}</td>
      <td><span class="role-badge role-${user.role}">${user.role === 'admin' ? '管理员' : '普通用户'}</span></td>
      <td><span class="status-badge status-${user.status}">${user.status === 'enabled' ? '启用' : '禁用'}</span></td>
      <td>${user.created_at || '-'}</td>
      <td>${user.last_login_at || '-'}</td>
      <td>
        <div class="operation-btns">
          <button class="btn btn-small btn-primary" onclick="showEditUserModal(${user.id})">编辑</button>
          <button class="btn btn-small btn-secondary" onclick="showResetPasswordModal(${user.id})">重置密码</button>
          <button class="btn btn-small ${user.status === 'enabled' ? 'btn-danger' : 'btn-primary'}" onclick="toggleUserStatus(${user.id}, '${user.status}')">
            ${user.status === 'enabled' ? '禁用' : '启用'}
          </button>
        </div>
      </td>
    </tr>
  `).join('');
}

function renderPagination(data) {
  const pagination = document.getElementById('pagination');
  if (!pagination) return;

  const { pageNum, pageSize, total } = data;
  const totalPages = Math.ceil(total / pageSize);

  if (totalPages <= 1) {
    pagination.innerHTML = '';
    return;
  }

  let html = `
    <button class="page-btn" ${pageNum === 1 ? 'disabled' : ''} onclick="changePage(${pageNum - 1})">上一页</button>
  `;

  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="page-btn ${i === pageNum ? 'active' : ''}" onclick="changePage(${i})">${i}</button>`;
  }

  html += `
    <button class="page-btn" ${pageNum === totalPages ? 'disabled' : ''} onclick="changePage(${pageNum + 1})">下一页</button>
  `;

  pagination.innerHTML = html;
}

function changePage(page) {
  currentPage = page;
  loadUsers();
}

function showAddUserModal() {
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalBody = document.getElementById('modalBody');
  const modalConfirm = document.getElementById('modalConfirm');

  modalTitle.textContent = '新增账号';
  modalBody.innerHTML = `
    <form id="addUserForm">
      <div class="form-group">
        <label for="newUsername">用户名</label>
        <input type="text" id="newUsername" placeholder="请输入用户名" required>
        <span class="error-message" id="addUserError"></span>
      </div>
      <div class="form-group">
        <label for="newPassword">初始密码</label>
        <input type="password" id="newPassword" placeholder="请输入密码（不少于6位）" required>
      </div>
      <div class="form-group">
        <label for="newRole">角色</label>
        <select id="newRole" class="search-select">
          <option value="user">普通用户</option>
          <option value="admin">管理员</option>
        </select>
      </div>
      <div class="form-group">
        <label for="newStatus">状态</label>
        <select id="newStatus" class="search-select">
          <option value="enabled">启用</option>
          <option value="disabled">禁用</option>
        </select>
      </div>
    </form>
  `;

  modal.classList.add('active');

  modalConfirm.onclick = async () => {
    const username = document.getElementById('newUsername').value.trim();
    const password = document.getElementById('newPassword').value;
    const role = document.getElementById('newRole').value;
    const status = document.getElementById('newStatus').value;

    if (!username || !password) {
      showError('addUserError', '请填写完整信息');
      return;
    }

    if (password.length < 6) {
      showError('addUserError', '密码长度不少于6位');
      return;
    }

    const result = await apiRequest(`${API_BASE}/admin/users`, {
      method: 'POST',
      body: JSON.stringify({ username, password, role, status })
    });

    if (result.code === 0) {
      closeModal();
      loadUsers();
    } else {
      showError('addUserError', result.message);
    }
  };
}

function showEditUserModal(userId) {
  apiRequest(`${API_BASE}/admin/users?pageNum=1&pageSize=100`).then(result => {
    if (result.code === 0) {
      const user = result.data.list.find(u => u.id === userId);
      if (!user) return;

      const modal = document.getElementById('modal');
      const modalTitle = document.getElementById('modalTitle');
      const modalBody = document.getElementById('modalBody');
      const modalConfirm = document.getElementById('modalConfirm');

      modalTitle.textContent = '编辑账号';
      modalBody.innerHTML = `
        <form id="editUserForm">
          <input type="hidden" id="editUserId" value="${user.id}">
          <div class="form-group">
            <label for="editUsername">用户名</label>
            <input type="text" id="editUsername" value="${user.username}" required>
            <span class="error-message" id="editUserError"></span>
          </div>
          <div class="form-group">
            <label for="editRole">角色</label>
            <select id="editRole" class="search-select">
              <option value="user" ${user.role === 'user' ? 'selected' : ''}>普通用户</option>
              <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>管理员</option>
            </select>
          </div>
          <div class="form-group">
            <label for="editStatus">状态</label>
            <select id="editStatus" class="search-select">
              <option value="enabled" ${user.status === 'enabled' ? 'selected' : ''}>启用</option>
              <option value="disabled" ${user.status === 'disabled' ? 'selected' : ''}>禁用</option>
            </select>
          </div>
        </form>
      `;

      modal.classList.add('active');

      modalConfirm.onclick = async () => {
        const id = document.getElementById('editUserId').value;
        const username = document.getElementById('editUsername').value.trim();
        const role = document.getElementById('editRole').value;
        const status = document.getElementById('editStatus').value;

        if (!username) {
          showError('editUserError', '请填写用户名');
          return;
        }

        const result = await apiRequest(`${API_BASE}/admin/users/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ username, role, status })
        });

        if (result.code === 0) {
          closeModal();
          loadUsers();
        } else {
          showError('editUserError', result.message);
        }
      };
    }
  });
}

function showResetPasswordModal(userId) {
  apiRequest(`${API_BASE}/admin/users?pageNum=1&pageSize=100`).then(result => {
    if (result.code === 0) {
      const user = result.data.list.find(u => u.id === userId);
      if (!user) return;

      const modal = document.getElementById('modal');
      const modalTitle = document.getElementById('modalTitle');
      const modalBody = document.getElementById('modalBody');
      const modalConfirm = document.getElementById('modalConfirm');

      modalTitle.textContent = `重置 ${user.username} 的密码`;
      modalBody.innerHTML = `
        <form id="resetPasswordForm">
          <input type="hidden" id="resetUserId" value="${user.id}">
          <div class="form-group">
            <label for="resetNewPassword">新密码</label>
            <input type="password" id="resetNewPassword" placeholder="请输入新密码（不少于6位）" required>
            <span class="error-message" id="resetPasswordError"></span>
          </div>
          <div class="form-group">
            <label for="resetConfirmPassword">确认密码</label>
            <input type="password" id="resetConfirmPassword" placeholder="请再次输入新密码" required>
          </div>
        </form>
      `;

      modal.classList.add('active');

      modalConfirm.onclick = async () => {
        const id = document.getElementById('resetUserId').value;
        const newPassword = document.getElementById('resetNewPassword').value;
        const confirmPassword = document.getElementById('resetConfirmPassword').value;

        if (!newPassword) {
          showError('resetPasswordError', '请输入新密码');
          return;
        }

        if (newPassword.length < 6) {
          showError('resetPasswordError', '密码长度不少于6位');
          return;
        }

        if (newPassword !== confirmPassword) {
          showError('resetPasswordError', '两次输入的密码不一致');
          return;
        }

        const result = await apiRequest(`${API_BASE}/admin/users/${id}/reset-password`, {
          method: 'POST',
          body: JSON.stringify({ newPassword })
        });

        if (result.code === 0) {
          closeModal();
          loadUsers();
        } else {
          showError('resetPasswordError', result.message);
        }
      };
    }
  });
}

async function toggleUserStatus(userId, currentStatus) {
  const newStatus = currentStatus === 'enabled' ? 'disabled' : 'enabled';
  const result = await apiRequest(`${API_BASE}/admin/users/${userId}`, {
    method: 'PUT',
    body: JSON.stringify({
      username: '',
      role: '',
      status: newStatus
    })
  });

  if (result.code === 0) {
    loadUsers();
  } else {
    alert(result.message);
  }
}

function initConfigManagement() {
  const saveConfigBtn = document.getElementById('saveConfigBtn');

  if (saveConfigBtn) {
    saveConfigBtn.addEventListener('click', async () => {
      hideError('homeMessageError');
      const homeMessage = document.getElementById('homeMessageTextarea').value.trim();

      if (!homeMessage) {
        showError('homeMessageError', '文案不能为空');
        return;
      }

      const result = await apiRequest(`${API_BASE}/admin/config/home-message`, {
        method: 'PUT',
        body: JSON.stringify({ homeMessage })
      });

      if (result.code === 0) {
        alert('保存成功');
        loadConfig();
      } else {
        showError('homeMessageError', result.message);
      }
    });
  }

  loadConfig();
}

async function loadConfig() {
  const result = await apiRequest(`${API_BASE}/admin/config/home-message`);
  if (result.code === 0) {
    document.getElementById('homeMessageTextarea').textContent = result.data.homeMessage;
    document.getElementById('configUpdatedBy').textContent = result.data.updatedBy || '-';
    document.getElementById('configUpdatedAt').textContent = result.data.updatedAt || '-';
  }
}

function initSettings() {
  const changePasswordForm = document.getElementById('changePasswordForm');
  if (!changePasswordForm) return;

  changePasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    hideError('oldPasswordError');
    hideError('newPasswordError');
    hideError('confirmPasswordError');
    hideError('changePasswordError');
    hideSuccess('changePasswordSuccess');

    const oldPassword = document.getElementById('oldPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (!oldPassword) {
      showError('oldPasswordError', '请输入旧密码');
      return;
    }
    if (!newPassword) {
      showError('newPasswordError', '请输入新密码');
      return;
    }
    if (newPassword.length < 6) {
      showError('newPasswordError', '新密码长度不少于6位');
      return;
    }
    if (newPassword !== confirmPassword) {
      showError('confirmPasswordError', '两次输入的密码不一致');
      return;
    }

    const result = await apiRequest(`${API_BASE}/auth/change-password`, {
      method: 'POST',
      body: JSON.stringify({ oldPassword, newPassword })
    });

    if (result.code === 0) {
      showSuccess('changePasswordSuccess', result.message);
      setTimeout(() => {
        window.location.href = '/login';
      }, 2000);
    } else {
      showError('changePasswordError', result.message);
    }
  });
}

function initLogout() {
  const logoutBtn = document.getElementById('logoutBtn');
  if (!logoutBtn) return;

  logoutBtn.addEventListener('click', async () => {
    if (confirm('确定要退出登录吗？')) {
      await apiRequest(`${API_BASE}/auth/logout`, { method: 'POST' });
      window.location.href = '/login';
    }
  });
}

function closeModal() {
  const modal = document.getElementById('modal');
  if (modal) {
    modal.classList.remove('active');
  }
}

document.addEventListener('click', (e) => {
  const modal = document.getElementById('modal');
  if (modal && e.target === modal) {
    closeModal();
  }
});

document.getElementById('modalClose')?.addEventListener('click', closeModal);
document.getElementById('modalCancel')?.addEventListener('click', closeModal);
