const data = window.QUIZ_DATA;
const $ = (selector) => document.querySelector(selector);
let list = [], index = 0, mode = 'practice', answers = {}, checked = {}, examFinished = false;
let shuffleQuestions = false, shuffleAnswers = false, reviewWrongOnly = false;
let optionOrders = {};
const unit = $('#unit'), kind = $('#kind'), card = $('#questionCard');
const wrongStorageKey = 'biology-quiz-wrong-v2';

function loadWrongIds() {
  try { return new Set(JSON.parse(localStorage.getItem(wrongStorageKey) || '[]').map(String)); }
  catch { return new Set(); }
}
let wrongIds = loadWrongIds();
function saveWrongIds() {
  try { localStorage.setItem(wrongStorageKey, JSON.stringify([...wrongIds])); } catch {}
  updateReviewButton();
}
function updateReviewButton() {
  const button = $('#reviewWrong');
  button.textContent = reviewWrongOnly ? `Đang ôn câu sai (${wrongIds.size}) · Thoát` : `Ôn câu sai (${wrongIds.size})`;
  button.classList.toggle('active', reviewWrongOnly);
}
function shuffleArray(items) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function norm(value) {
  return String(value ?? '').trim().toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, '').replace(/[.,;:()]/g, '');
}
function shortCorrect(q, value) { return !!q.answer && norm(value) === norm(q.answer); }
function typeName(type) { return type === 'mc' ? 'TRẮC NGHIỆM' : type === 'tf' ? 'ĐÚNG – SAI' : 'TRẢ LỜI NGẮN'; }
function isShowing(q) { return (mode === 'practice' && !!checked[q.id]) || (mode === 'exam' && examFinished); }

const units = [...new Set(data.map(q => q.unit))];
unit.innerHTML = '<option value="all">Tất cả bài học</option>' + units.map(u => `<option value="${esc(u)}">${esc(u)}</option>`).join('');

function rebuild() {
  list = data.filter(q => {
    if (reviewWrongOnly) return wrongIds.has(String(q.id));
    return (unit.value === 'all' || q.unit === unit.value) && (kind.value === 'all' || q.type === kind.value);
  });
  if (shuffleQuestions) list = shuffleArray(list);
  optionOrders = {};
  for (const q of list) {
    if (q.type === 'mc') optionOrders[q.id] = shuffleAnswers ? shuffleArray(q.options || []) : [...(q.options || [])];
  }
  index = 0; answers = {}; checked = {}; examFinished = false;
  updateReviewButton(); render();
}
unit.onchange = kind.onchange = () => { if (reviewWrongOnly) { reviewWrongOnly = false; } rebuild(); };
$('#shuffleQuestions').onchange = (event) => { shuffleQuestions = event.target.checked; rebuild(); };
$('#shuffleAnswers').onchange = (event) => { shuffleAnswers = event.target.checked; rebuild(); };
$('#reviewWrong').onclick = () => {
  if (reviewWrongOnly) { reviewWrongOnly = false; rebuild(); return; }
  if (!wrongIds.size) { alert('Bạn chưa có câu sai nào được lưu. Hãy làm bài và kiểm tra đáp án trước nhé!'); return; }
  unit.value = 'all'; kind.value = 'all'; reviewWrongOnly = true; rebuild();
};
function current() { return list[index]; }
function displayLetter(q, key) {
  const order = optionOrders[q.id] || q.options || [];
  const pos = order.findIndex(o => o.key === key);
  return pos < 0 ? key : String.fromCharCode(65 + pos);
}
function updateWrongStatus(q, correct) {
  if (q.type === 'mc' && !q.answer) return;
  if (correct) wrongIds.delete(String(q.id)); else wrongIds.add(String(q.id));
  saveWrongIds();
}
function isCorrect(q) {
  const answer = answers[q.id];
  if (q.type === 'mc') return !!q.answer && answer === q.answer;
  if (q.type === 'tf') return (q.statements || []).every((s, i) => answer?.[i] === s.answer);
  return shortCorrect(q, answer);
}
function detailNo(text) {
  let m = String(text).trim().match(/^\(?([0-9]+)\)?\s*[.)]/);
  if (m) return Number(m[1]);
  m = String(text).trim().match(/^([IVXLC]+)\s*[.)]/i);
  if (m) {
    const vals = {I:1,V:5,X:10,L:50,C:100}; let total=0,prev=0;
    for (const ch of m[1].toUpperCase().split('').reverse()) { const v=vals[ch]||0; total += v<prev ? -v : v; prev=v; }
    return total || null;
  }
  return null;
}
function renderShortDetails(q, reveal) {
  if (!q.details?.length) return '';
  const correct = new Set((q.correctItems || []).map(Number));
  const rows = q.details.map(line => {
    const n = detailNo(line), isCorrectItem = reveal && n !== null && correct.has(n);
    return `<div class="short-detail ${isCorrectItem ? 'is-correct' : ''}">${isCorrectItem ? '<span class="detail-mark">✓ Đúng</span>' : ''}<span>${esc(line)}</span></div>`;
  }).join('');
  return `<section class="short-details"><h3>Các dữ kiện / đề mục trong câu hỏi</h3>${rows}</section>`;
}
function feedback(q) {
  if (q.type === 'mc') {
    if (!q.answer) return '<div class="feedback">Tài liệu không gạch chân đáp án cho câu này nên câu không được tính điểm.</div>';
    const correctOption = (q.options || []).find(o => o.key === q.answer);
    const letter = displayLetter(q, q.answer);
    const correctText = correctOption ? ` — ${esc(correctOption.text)}` : '';
    return `<div class="feedback ${answers[q.id] === q.answer ? 'good' : 'bad'}">${answers[q.id] === q.answer ? 'Chính xác!' : 'Chưa chính xác.'} Đáp án đúng: <b>${letter}${correctText}</b>.</div>`;
  }
  if (q.type === 'tf') {
    const right = (q.statements || []).filter((s, i) => answers[q.id]?.[i] === s.answer).length;
    const total = (q.statements || []).length;
    const key = (q.statements || []).map(s => s.answer ? 'Đ' : 'S').join(' – ');
    return `<div class="feedback ${right === total ? 'good' : 'bad'}">Bạn đúng ${right}/${total} ý. Đáp án theo phần gạch chân: <b>${key}</b>.</div>`;
  }
  const right = shortCorrect(q, answers[q.id]);
  let note = q.explanation ? `<div class="source-note"><b>Chú thích trong ngoặc của đề:</b> ${esc(q.explanation)}</div>` : '';
  if (q.correctItems?.length) note += `<div class="source-note"><b>Mục được đánh dấu đúng:</b> ${q.correctItems.join(', ')}</div>`;
  return `<div class="feedback ${right ? 'good' : 'bad'}">${right ? 'Chính xác!' : 'Chưa chính xác.'} Đáp án đúng: <b>${esc(q.answer || 'Chưa ghi đáp án')}</b>.${note}</div>`;
}
function render() {
  $('#total').textContent = list.length;
  $('#done').textContent = Object.keys(answers).length;
  $('#score').textContent = examFinished ? `${getScore()}/${getMax()}` : '—';
  updateReviewButton();
  if (!list.length) {
    card.innerHTML = `<div class="empty">${reviewWrongOnly ? 'Bạn đã ôn xong các câu sai hoặc danh sách hiện không còn câu nào.' : 'Không có câu hỏi phù hợp với bộ lọc.'}</div>`;
    $('#counter').textContent = ''; $('#typeLabel').textContent = ''; $('#bar').style.width = '0%';
    $('#prev').disabled = true; $('#next').disabled = true; $('#check').style.display = 'none';
    return;
  }
  $('#prev').disabled = index === 0;
  $('#next').disabled = false;
  const q = current(), reveal = isShowing(q);
  $('#counter').textContent = `${reviewWrongOnly ? 'ÔN CÂU SAI · ' : 'CÂU '}${index + 1} / ${list.length}`;
  $('#typeLabel').textContent = typeName(q.type);
  $('#bar').style.width = `${(index + 1) / list.length * 100}%`;
  $('#check').style.display = mode === 'practice' ? 'inline-block' : 'none';
  $('#next').textContent = index === list.length - 1 ? (mode === 'exam' && !examFinished ? 'Nộp bài →' : 'Hoàn tất →') : 'Câu tiếp →';

  let html = `<div class="unitname">${esc(q.unit)}</div><div class="qtitle">${esc(q.question)}</div>`;
  if (q.images?.length) html += `<div class="qimages">${q.images.map(src => `<img src="${esc(src)}" alt="Hình minh họa trong đề cương" data-zoom="${esc(src)}">`).join('')}</div>`;
  if (q.type === 'mc') {
    const order = optionOrders[q.id] || q.options || [];
    html += `<div class="options">${order.map((o, i) => `<label class="option ${answers[q.id] === o.key ? 'selected' : ''} ${reveal && o.key === q.answer ? 'correct' : ''} ${reveal && answers[q.id] === o.key && o.key !== q.answer ? 'wrong' : ''}"><input type="radio" name="mc" value="${esc(o.key)}" ${answers[q.id] === o.key ? 'checked' : ''} ${mode === 'exam' && examFinished ? 'disabled' : ''}><span class="letter">${String.fromCharCode(65 + i)}.</span><span>${esc(o.text)}</span></label>`).join('')}</div>`;
  } else if (q.type === 'tf') {
    html += `<div class="statements">${(q.statements || []).map((s, i) => `<div class="statement"><p><b>${String.fromCharCode(97 + i)}.</b> ${esc(s.text)}</p><div class="choices">${['Đúng', 'Sai'].map(v => {
      const bool = v === 'Đúng', selected = answers[q.id]?.[i] === bool;
      return `<button data-tf="${i}" data-value="${bool}" class="${selected ? 'chosen' : ''} ${reveal && s.answer === bool ? 'correct' : ''} ${reveal && selected && s.answer !== bool ? 'wrong' : ''}" ${mode === 'exam' && examFinished ? 'disabled' : ''}>${v}</button>`;
    }).join('')}</div></div>`).join('')}</div>`;
  } else {
    html += `<div class="short-answer"><label for="shortInput">Nhập đáp án của bạn</label><input id="shortInput" autocomplete="off" placeholder="Nhập con số / dãy số..." value="${esc(answers[q.id] || '')}" ${mode === 'exam' && examFinished ? 'disabled' : ''}></div>`;
    html += renderShortDetails(q, reveal);
  }
  if (reveal) html += feedback(q);
  card.innerHTML = html;

  card.querySelectorAll('input[name="mc"]').forEach(el => el.onchange = () => {
    answers[q.id] = el.value; delete checked[q.id]; render();
  });
  card.querySelectorAll('[data-tf]').forEach(el => el.onclick = () => {
    if (!answers[q.id]) answers[q.id] = {};
    answers[q.id][Number(el.dataset.tf)] = el.dataset.value === 'true';
    delete checked[q.id]; render();
  });
  const shortInput = $('#shortInput');
  if (shortInput) shortInput.oninput = () => {
    answers[q.id] = shortInput.value;
    $('#done').textContent = Object.keys(answers).length;
  };
  card.querySelectorAll('[data-zoom]').forEach(el => el.onclick = () => openZoom(el.dataset.zoom));
  $('#done').textContent = Object.keys(answers).length;
}
function getMax() {
  return list.reduce((sum, q) => sum + (q.type === 'mc' ? (q.answer ? 1 : 0) : q.type === 'tf' ? (q.statements?.length || 0) : (q.answer ? 1 : 0)), 0);
}
function getScore() {
  return list.reduce((sum, q) => {
    const a = answers[q.id];
    if (q.type === 'mc') return sum + (q.answer && a === q.answer ? 1 : 0);
    if (q.type === 'tf') return sum + (q.statements || []).filter((s, i) => a?.[i] === s.answer).length;
    return sum + (shortCorrect(q, a) ? 1 : 0);
  }, 0);
}
function check() {
  const q = current(); if (!q) return;
  checked[q.id] = true;
  updateWrongStatus(q, isCorrect(q));
  if (reviewWrongOnly && isCorrect(q)) {
    list = list.filter(item => String(item.id) !== String(q.id));
    if (index >= list.length) index = Math.max(0, list.length - 1);
    if (!list.length) {
      reviewWrongOnly = false;
      rebuild();
      alert('Bạn đã ôn xong toàn bộ câu sai. Những câu vừa làm đúng đã được gỡ khỏi danh sách ôn tập.');
      return;
    }
  }
  render();
}
function finishExam() {
  examFinished = true;
  for (const q of list) {
    if (q.type === 'mc' && !q.answer) continue;
    updateWrongStatus(q, isCorrect(q));
    checked[q.id] = true;
  }
  render();
  alert(`Bạn đạt ${getScore()}/${getMax()} điểm.`);
}
$('#check').onclick = check;
$('#prev').onclick = () => { if (index > 0) { index--; render(); } };
$('#next').onclick = () => {
  if (!list.length) return;
  if (index < list.length - 1) { index++; render(); return; }
  if (mode === 'exam' && !examFinished) { finishExam(); return; }
  if (reviewWrongOnly) { index = 0; render(); return; }
  index = 0; render();
};
$('#practice').onclick = () => setMode('practice');
$('#exam').onclick = () => setMode('exam');
function setMode(nextMode) {
  mode = nextMode; examFinished = false; checked = {}; answers = {};
  $('#practice').classList.toggle('active', mode === 'practice');
  $('#exam').classList.toggle('active', mode === 'exam');
  rebuild();
}
function openZoom(src) {
  const overlay = document.createElement('div'); overlay.className = 'lightbox show';
  overlay.innerHTML = `<button aria-label="Đóng">×</button><img src="${esc(src)}" alt="Hình phóng to">`;
  overlay.onclick = () => overlay.remove(); document.body.appendChild(overlay);
}
rebuild();
