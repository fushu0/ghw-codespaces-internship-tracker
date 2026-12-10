export const statuses = Object.freeze({
  planned: '待投递',
  applied: '已投递',
  assessment: '笔试',
  interview: '面试',
  offer: 'Offer',
  rejected: '拒绝',
});

export const storageKey = 'ghw-internship-tracker:v1';

export function normalizeApplication(input) {
  const company = typeof input.company === 'string' ? input.company.trim() : '';
  const role = typeof input.role === 'string' ? input.role.trim() : '';
  const date = typeof input.date === 'string' ? input.date : '';
  const { status } = input;
  if (!company || company.length > 80) throw new Error('请输入 1–80 个字符的公司名称。');
  if (!role || role.length > 100) throw new Error('请输入 1–100 个字符的岗位名称。');
  const parsedDate = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date.startsWith('0000') ||
      Number.isNaN(parsedDate.valueOf()) || parsedDate.toISOString().slice(0, 10) !== date) {
    throw new Error('请输入有效的投递日期。');
  }
  if (typeof status !== 'string' || !Object.hasOwn(statuses, status)) throw new Error('请选择有效的投递状态。');
  return { company, role, date, status };
}

export function filterApplications(applications, search, status) {
  const term = search.trim().toLocaleLowerCase('zh-CN');
  return applications.filter((record) =>
    (!status || status === record.status) &&
    (record.company.toLocaleLowerCase('zh-CN').includes(term) || record.role.toLocaleLowerCase('zh-CN').includes(term))
  ).sort((left, right) => right.date.localeCompare(left.date));
}

export function readApplications(storage) {
  const raw = storage.getItem(storageKey);
  if (raw === null) return [];
  const records = JSON.parse(raw);
  if (!Array.isArray(records)) throw new Error('Invalid application list');
  const ids = new Set();
  return records.map((record) => {
    if (!record || typeof record.id !== 'string' || !record.id || ids.has(record.id)) {
      throw new Error('Invalid application identifier');
    }
    ids.add(record.id);
    return { id: record.id, ...normalizeApplication(record) };
  });
}

function setupTracker() {
  const element = (id) => document.getElementById(id);
  const add = element('add');
  const editor = element('editor');
  const form = element('application-form');
  const search = element('search');
  const statusFilter = element('status-filter');
  const recordsList = element('records');
  const deleteDialog = element('remove-dialog');
  let applications = [];
  let editingId;
  let removingId;

  for (const [value, label] of Object.entries(statuses)) {
    statusFilter.add(new Option(label, value));
    form.elements.status.add(new Option(label, value));
  }

  try {
    applications = readApplications(localStorage);
  } catch {
    setMessage('storage-error', '无法读取本机保存的记录。已暂停写入，请检查浏览器存储权限后刷新。');
    add.disabled = true;
  }

  add.addEventListener('click', () => openEditor());
  search.addEventListener('input', render);
  statusFilter.addEventListener('change', render);
  element('cancel-edit').addEventListener('click', () => editor.close());

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    let values;
    try {
      values = normalizeApplication(Object.fromEntries(new FormData(form)));
    } catch (error) {
      setMessage('form-error', error.message);
      return;
    }
    const next = editingId === undefined
      ? [{ id: newRecordId(), ...values }, ...applications]
      : applications.map((record) => record.id === editingId ? { id: editingId, ...values } : record);
    if (save(next, editingId === undefined ? '投递记录已添加。' : '投递记录已更新。', 'form-error')) {
      editor.close();
      restoreRecordFocus();
    }
  });

  deleteDialog.addEventListener('close', () => {
    if (deleteDialog.returnValue === 'delete') {
      save(applications.filter((record) => record.id !== removingId), '投递记录已删除。');
      restoreRecordFocus();
    }
    removingId = undefined;
  });

  render();

  function newRecordId() {
    let id;
    do {
      id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    } while (applications.some((record) => record.id === id));
    return id;
  }

  function setMessage(id, message) {
    const target = element(id);
    target.textContent = message;
    target.hidden = !message;
  }

  function save(next, notice, errorElement = 'storage-error') {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      setMessage(errorElement, '保存失败。请检查浏览器的本地存储权限或空间，再重试。');
      return false;
    }
    applications = next;
    setMessage('storage-error', '');
    setMessage('notice', notice);
    render();
    return true;
  }

  function openEditor(record) {
    editingId = record?.id;
    form.reset();
    setMessage('form-error', '');
    element('editor-title').textContent = record ? '编辑投递' : '新增投递';
    if (record) {
      for (const key of ['company', 'role', 'date', 'status']) form.elements[key].value = record[key];
    } else {
      const now = new Date();
      form.elements.date.value = new Date(now.valueOf() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
    }
    editor.showModal();
  }

  function restoreRecordFocus() {
    if (document.activeElement === document.body) add.focus();
  }

  function render() {
    const visible = filterApplications(applications, search.value, statusFilter.value);
    element('stat-total').textContent = applications.length;
    element('stat-active').textContent = applications.filter(({ status }) => ['applied', 'assessment', 'interview'].includes(status)).length;
    element('stat-offers').textContent = applications.filter(({ status }) => status === 'offer').length;
    element('record-count').textContent = `显示 ${visible.length} / ${applications.length} 条`;
    element('empty').hidden = visible.length !== 0;
    const filtered = search.value.trim() || statusFilter.value;
    element('empty-heading').textContent = filtered ? '没有符合条件的记录' : '还没有投递记录';
    element('empty-copy').textContent = filtered ? '试试其他关键词或状态。' : '新增一条投递，开始记录你的实习申请。';
    recordsList.replaceChildren(...visible.map(createRecordRow));
  }

  function createRecordRow(record) {
    const row = document.createElement('li');
    row.className = 'record';
    const name = document.createElement('div');
    name.className = 'record-name';
    const company = document.createElement('strong');
    company.textContent = record.company;
    const role = document.createElement('span');
    role.textContent = record.role;
    name.append(company, role);

    const date = document.createElement('time');
    date.dateTime = record.date;
    date.textContent = record.date;

    const status = document.createElement('div');
    status.className = 'record-status';
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.dataset.status = record.status;
    badge.textContent = statuses[record.status];
    status.append(badge);

    const actions = document.createElement('div');
    actions.className = 'row-actions';
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'text-button';
    edit.textContent = '编辑';
    edit.setAttribute('aria-label', `编辑 ${record.company} ${record.role}`);
    edit.addEventListener('click', () => openEditor(record));

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'text-button remove';
    remove.textContent = '删除';
    remove.setAttribute('aria-label', `删除 ${record.company} ${record.role}`);
    remove.addEventListener('click', () => {
      removingId = record.id;
      deleteDialog.returnValue = 'cancel';
      element('remove-summary').textContent = `${record.company} · ${record.role}`;
      deleteDialog.showModal();
    });
    actions.append(edit, remove);
    row.append(name, date, status, actions);
    return row;
  }
}

if (typeof document !== 'undefined') setupTracker();
