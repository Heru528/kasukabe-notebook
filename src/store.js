const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function dateKey(value = Date.now()) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) throw Error('日期格式不正确');
  if (dateKey(new Date(s + 'T12:00:00')) !== s) throw Error('日期不存在');
  return s;
}
function splitSession(session, end = session.end) {
  const pieces = [];
  let start = session.start;
  while (start < end) {
    const d = new Date(start);
    const midnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const stop = Math.min(end, midnight);
    pieces.push({ date: dateKey(start), ms: stop - start, start, end: stop });
    start = stop;
  }
  return pieces;
}
const blank = () => ({ version: 1, revision: 0, days: {}, sessions: [], todos: [], active: null, paused: null, drafts: {}, goalHours: 8 });
function check(s) {
  if (!s || s.version !== 1 || !s.days || !Array.isArray(s.sessions) || !Array.isArray(s.todos)) throw Error('数据文件格式异常');
  if (s.active && (!Number.isFinite(s.active.start) || !s.active.id)) throw Error('计时数据异常');
  for (const session of s.sessions) if (!session.id || !Number.isFinite(session.start) || !Number.isFinite(session.end) || session.end < session.start) throw Error('工作时段数据异常');
  s.paused ||= null; s.drafts ||= {};
  for (const day of Object.values(s.days)) day.completions ||= [];
  for (const todo of s.todos) todo.subtasks ||= [];
  return s;
}
class Store {
  constructor(root, clock = Date.now) {
    this.root = root; this.clock = clock;
    for (const dir of ['数据库', '工作记录', '工作时长', '工作时长/每日', '待做事项', '备份', '导出']) fs.mkdirSync(path.join(root, dir), { recursive: true });
    this.file = path.join(root, '数据库', 'notebook.json');
    this.warning = '';
    if (fs.existsSync(this.file)) {
      try { this.state = check(JSON.parse(fs.readFileSync(this.file, 'utf8'))); }
      catch (error) {
        const previous = this.file + '.previous';
        if (!fs.existsSync(previous)) throw Error('数据文件无法读取，请保留现有文件并从备份恢复。' + error.message);
        this.state = check(JSON.parse(fs.readFileSync(previous, 'utf8')));
        fs.copyFileSync(this.file, this.file + '.damaged-' + this.clock());
        this.warning = '已从上一份有效数据恢复，异常文件已保留在数据库文件夹。';
        this.atomic(this.file, JSON.stringify(this.state, null, 2));
      }
    } else {
      this.state = blank();
    }
    this.persist(this.state);
  }
  atomic(file, text) {
    const temp = file + '.tmp';
    const fd = fs.openSync(temp, 'w');
    try { fs.writeFileSync(fd, text, 'utf8'); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
    fs.renameSync(temp, file);
  }
  persist(state, onlyBond = false) {
    const text = JSON.stringify(state, null, 2);
    if (fs.existsSync(this.file)) fs.copyFileSync(this.file, this.file + '.previous');
    this.atomic(this.file, text);
    try {
      this.atomic(path.join(this.root, '备份', dateKey(this.clock()) + '.json'), text);
      if (onlyBond) { this.warning = ''; return; }
      const days = {}, months = {}, previous = this.state;
      for (const session of state.sessions) for (const part of splitSession(session)) {
        const row = { ...part, label: session.label, notes: session.notes || '', sessionId: session.id };
        (days[part.date] ||= []).push(row); (months[part.date.slice(0, 7)] ||= []).push(row);
      }
      const oldDates = new Set(Object.keys(previous?.days || {}));
      if (previous?.active) oldDates.add(dateKey(previous.active.start));
      const oldMonths = new Set();
      for (const session of previous?.sessions || []) for (const part of splitSession(session)) { oldDates.add(part.date); oldMonths.add(part.date.slice(0, 7)); }
      for (const date of new Set([...oldDates, ...Object.keys(state.days), ...Object.keys(days), ...(state.active ? [dateKey(state.active.start)] : [])])) {
        const sessions = (days[date] || []).sort((a, b) => a.start - b.start);
        const work = { date, totalMs: sessions.reduce((n, s) => n + s.ms, 0), sessions, activeSession: state.active && dateKey(state.active.start) === date ? state.active : null };
        const day = state.days[date] || { title: '', body: '', mood: '', completions: [] };
        this.derived(path.join(this.root, '工作记录', date + '.json'), { ...day, ...work });
        this.derived(path.join(this.root, '工作时长', '每日', date + '.json'), work);
      }
      for (const month of new Set([...oldMonths, ...Object.keys(months)])) this.derived(path.join(this.root, '工作时长', month + '.json'), months[month] || []);
      this.derived(path.join(this.root, '待做事项', 'todos.json'), state.todos);
      if (this.warning.startsWith('主数据已保存')) this.warning = '';
    } catch (error) { this.warning = '主数据已保存，但分类副本或备份写入失败：' + error.message; }
  }
  derived(file, data) {
    const text = JSON.stringify(data, null, 2);
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) this.atomic(file, text);
  }
  read() { return { ...structuredClone(this.state), dataRoot: this.root, warning: this.warning }; }
  act(type, payload = {}) {
    const state = structuredClone(this.state), now = this.clock();
    const dayFor = date => state.days[validDate(date)] ||= { title: '', body: '', mood: '', completions: [] };
    const todoFor = id => { const t = state.todos.find(t => t.id === id); if (!t) throw Error('待做事项不存在'); return t; };
    const sessionFor = id => { const s = state.sessions.find(s => s.id === id); if (!s) throw Error('工作时段不存在'); return s; };
    const str = value => String(value ?? '').slice(0, 200000);
    const label = value => { const s = str(value).trim().slice(0, 300); if (!s) throw Error('请先填写这段时间在做什么'); return s; };
    const validateTimes = (start, end, excludeId) => {
      if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) throw Error('结束时间必须晚于开始时间');
      if (end > now || start > now) throw Error('不能补记未来的工作时段');
      const intervals = [...state.sessions, ...(state.active ? [{ ...state.active, end: now }] : [])];
      if (intervals.some(s => s.id !== excludeId && start < s.end && end > s.start)) throw Error('这个时间段与已有工作记录重叠，请调整时间');
    };
    const finish = () => {
      if (!state.active) throw Error('当前没有正在进行的计时');
      if (now < state.active.start) throw Error('系统时间早于计时开始时间，请校准系统时间后结束计时');
      const s = { ...state.active, end: now };
      if (s.end > s.start) { validateTimes(s.start, s.end, s.id); state.sessions.push(s); }
      state.active = null;
      return s;
    };
    switch (type) {
      case 'timerStart':
        if (state.active) throw Error('已经有正在进行的计时');
        if (state.sessions.some(s => s.end > now)) throw Error('系统时间早于已有工作记录，请先校准系统时间');
        state.active = { id: crypto.randomUUID(), start: now, label: label(payload.label), notes: str(payload.notes) }; state.paused = null; state.drafts.timer = ''; break;
      case 'timerStop':
        finish(); state.paused = null; break;
      case 'timerPause': {
        const s = finish(); state.paused = { label: s.label, notes: s.notes || '' }; break;
      }
      case 'timerResume':
        if (state.active || !state.paused) throw Error('当前没有可以继续的工作');
        if (state.sessions.some(s => s.end > now)) throw Error('请先校准系统时间');
        state.active = { id: crypto.randomUUID(), start: now, ...state.paused }; state.paused = null; break;
      case 'pauseClear': state.paused = null; break;
      case 'activeEdit': {
        if (!state.active) throw Error('当前没有正在进行的计时');
        const start = payload.start ?? state.active.start;
        if (!Number.isFinite(start) || start < 0 || start > now) throw Error('开始时间不能晚于现在');
        if (start < now) validateTimes(start, now, state.active.id);
        state.active = { ...state.active, start, label: label(payload.label), notes: str(payload.notes) }; break;
      }
      case 'sessionAdd':
        validateTimes(payload.start, payload.end);
        state.sessions.push({ id: crypto.randomUUID(), start: payload.start, end: payload.end, label: label(payload.label), notes: str(payload.notes), manual: true, updatedAt: now }); break;
      case 'sessionEdit': {
        const s = sessionFor(payload.id); validateTimes(payload.start, payload.end, s.id);
        Object.assign(s, { start: payload.start, end: payload.end, label: label(payload.label), notes: str(payload.notes), updatedAt: now }); break;
      }
      case 'sessionDelete': sessionFor(payload.id); state.sessions = state.sessions.filter(s => s.id !== payload.id); break;
      case 'draftSave':
        if (!['timer', 'todo', 'subtasks'].includes(payload.key)) throw Error('未知草稿类型');
        state.drafts[payload.key] = structuredClone(payload.value); break;
      case 'play':
        state.bond = (state.bond || 0) + 1; break;
      case 'moodSave': {
        if (validDate(payload.date) > dateKey(now)) throw Error('请选择今天或过去的日期');
        const day = dayFor(payload.date);
        day.mood = str(payload.mood);
        day.moodNote = str(payload.note);
        day.moodAt = day.mood || day.moodNote.trim() ? now : null;
        break;
      }
      case 'diarySave': {
        const day = dayFor(payload.date);
        day.title = str(payload.title); day.body = str(payload.body); day.mood = str(payload.mood);
        if (payload.explicitMood || day.mood && day.mood !== '晴朗') day.moodAt = now;
        if (!day.mood && !day.moodNote?.trim()) day.moodAt = null; day.updatedAt = now;
        break;
      }
      case 'completionSave': {
        const c = dayFor(payload.date).completions.find(c => c.id === payload.id);
        if (!c) throw Error('完成记录不存在');
        c.notes = str(payload.notes);
        const t = state.todos.find(t => t.id === c.id); if (t) t.completionNotes = c.notes;
        break;
      }
      case 'todoAdd':
        if (!str(payload.title).trim()) throw Error('请填写待做事项');
        state.todos.push({ id: crypto.randomUUID(), title: str(payload.title).trim(), notes: str(payload.notes), due: payload.due ? validDate(payload.due) : '', createdAt: now, done: false, completedAt: null, subtasks: [] });
        state.drafts.todo = { title: '', notes: '', due: dateKey(now) }; break;
      case 'todoEdit': {
        const t = todoFor(payload.id);
        if (!str(payload.title).trim()) throw Error('请填写待做事项');
        t.title = str(payload.title).trim(); t.notes = str(payload.notes); t.due = payload.due ? validDate(payload.due) : '';
        if (t.done) {
          const c = state.days[dateKey(t.completedAt)]?.completions.find(c => c.id === t.id);
          if (c) c.title = t.title;
        }
        break;
      }
      case 'todoToggle': {
        const t = todoFor(payload.id);
        if (!t.done) {
          t.done = true; t.completedAt = now;
          t.subtasks.forEach(s => { s.done = true; });
          dayFor(dateKey(now)).completions.push({ id: t.id, title: t.title, notes: t.completionNotes ?? [t.notes, ...t.subtasks.map(s => `✓ ${s.title}`)].filter(Boolean).join('\n'), completedAt: now });
        } else {
          const day = state.days[dateKey(t.completedAt)];
          if (day) { const c = day.completions.find(c => c.id === t.id); if (c) t.completionNotes = c.notes; day.completions = day.completions.filter(c => c.id !== t.id); }
          t.done = false; t.completedAt = null;
        }
        break;
      }
      case 'subtaskAdd': {
        const t = todoFor(payload.id);
        if (t.done) throw Error('先撤销完成，再调整小步骤');
        if (!str(payload.title).trim()) throw Error('请填写小步骤');
        t.subtasks.push({ id: crypto.randomUUID(), title: str(payload.title).trim(), done: false });
        if (state.drafts.subtasks) delete state.drafts.subtasks[t.id]; break;
      }
      case 'subtaskToggle': {
        const t = todoFor(payload.id);
        if (t.done) throw Error('先撤销完成，再调整小步骤');
        const s = t.subtasks.find(s => s.id === payload.subtaskId);
        if (!s) throw Error('小步骤不存在'); s.done = !s.done; break;
      }
      case 'todoDelete':
        state.todos = state.todos.filter(t => t.id !== payload.id);
        if (state.drafts.subtasks) delete state.drafts.subtasks[payload.id];
        break;
      case 'goalSet':
        if (!(payload.hours >= 0.5 && payload.hours <= 24)) throw Error('每日目标应在 0.5 至 24 小时之间');
        state.goalHours = Number(payload.hours); break;
      default: throw Error('未知操作');
    }
    state.revision = (state.revision || 0) + 1;
    this.persist(state, type === 'play' && !this.warning); this.state = state;
    return this.read();
  }
}
module.exports = { Store, dateKey, splitSession };
