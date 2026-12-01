'use strict';

/* ============================================================
   Modern Calculator — script.js (FIXED)
   FIX: history variable ka naam `calcHistory` kiya gaya hai.
   Pehle `history` naam browser ke built-in window.history se
   clash kar raha tha jiski wajah se script crash ho rahi thi
   aur equals par answer show/save nahi ho raha tha.
   Ab equals: (1) answer dikhata hai, (2) phir history save karta hai.
   ============================================================ */

/* ---------- element refs ---------- */
const resultEl = document.getElementById('result');
const exprEl = document.getElementById('expression');
const keysEl = document.getElementById('keys');
const themeBtn = document.getElementById('themeBtn');
const historyBtn = document.getElementById('historyBtn');
const historyPanel = document.getElementById('historyPanel');
const historyListEl = document.getElementById('historyList');
const historyEmptyEl = document.getElementById('historyEmpty');
const clearHistoryBtn = document.getElementById('clearHistory');

/* ---------- state ---------- */
let current = '0';    // raw string being typed / displayed
let previous = null;   // accumulated operand (number)
let operator = null;   // pending operator: + − × ÷
let overwrite = true;   // next digit replaces `current`
let justEvaluated = false;
let error = false;
let calcHistory = [];     // ← FIXED: properly declared, clash-free naam
const MAX_DIGITS = 15;

/* ---------- safe storage (private mode me bhi crash na ho) ---------- */
const store = {
    get(k) { try { return localStorage.getItem(k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch { /* ignore */ } },
};

/* ---------- formatting helpers ---------- */
function formatResult(n) {
    if (!isFinite(n)) return 'Error';
    if (Math.abs(n) >= 1e15 || (n !== 0 && Math.abs(n) < 1e-9)) {
        return n.toExponential(6)
            .replace(/(\.\d*?)0+e/, '$1e')
            .replace(/\.e/, 'e');
    }
    return String(parseFloat(n.toPrecision(12))); // float noise clean: 0.1+0.2 → 0.3
}

function groupDigits(str) {
    if (str.includes('e')) return str;
    const neg = str.startsWith('-');
    let s = neg ? str.slice(1) : str;
    const dot = s.indexOf('.');
    let int = dot === -1 ? s : s.slice(0, dot);
    const dec = dot === -1 ? '' : s.slice(dot);
    if (int) int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + int + dec;
}

const displayValue = str => (str === 'Error' ? str : groupDigits(str));
const fmtNum = n => displayValue(formatResult(n));

function compute(a, b, op) {
    switch (op) {
        case '+': return a + b;
        case '−': return a - b;
        case '×': return a * b;
        case '÷': return b === 0 ? NaN : a / b;
    }
    return NaN;
}

/* ---------- display ---------- */
function fitResult() {
    const len = resultEl.textContent.length;
    let size = '3rem';
    if (len > 18) size = '1.5rem';
    else if (len > 14) size = '1.9rem';
    else if (len > 11) size = '2.4rem';
    else if (len > 9) size = '2.7rem';
    resultEl.style.fontSize = size;
}

function updateDisplay() {
    if (operator !== null && previous !== null) {
        exprEl.textContent = `${fmtNum(previous)} ${operator}`;
    } else if (!justEvaluated) {
        exprEl.textContent = '\u00A0';
    }
    resultEl.textContent = error ? 'Error' : displayValue(current);
    resultEl.classList.toggle('error', error);
    fitResult();
    document.querySelectorAll('.key[data-action="op"]').forEach(btn => {
        btn.classList.toggle('active', operator === btn.dataset.op && previous !== null);
    });
}

/* ---------- actions ---------- */
function clearAll() {
    current = '0'; previous = null; operator = null;
    overwrite = true; justEvaluated = false; error = false;
    updateDisplay();
}

function setError() {
    error = true; current = 'Error';
    previous = null; operator = null;
    overwrite = true; justEvaluated = false;
    updateDisplay();
}

function inputDigit(d) {
    if (justEvaluated) { previous = null; justEvaluated = false; }
    if (overwrite) {
        current = d === '.' ? '0.' : d;
        overwrite = false;
    } else if (d === '.') {
        if (current.includes('.')) return;
        current += '.';
    } else {
        if (current.replace(/[-.]/g, '').length >= MAX_DIGITS) return;
        if (current === '0') current = d;
        else if (current === '-0') current = '-' + d;
        else current += d;
    }
    updateDisplay();
}

function setOperator(op) {
    if (operator !== null && !overwrite) {
        const result = compute(previous, parseFloat(current), operator);
        if (!isFinite(result)) { setError(); return; }
        previous = parseFloat(formatResult(result));
        current = formatResult(result);
    } else if (previous === null) {
        previous = parseFloat(current);
    }
    operator = op;
    overwrite = true;
    justEvaluated = false;
    updateDisplay();
}

function equals() {
    if (operator === null || previous === null) return;
    const a = previous, b = parseFloat(current);
    const result = compute(a, b, operator);
    if (!isFinite(result)) { setError(); return; }

    const resultStr = formatResult(result);
    const exprStr = `${fmtNum(a)} ${operator} ${fmtNum(b)} =`;

    // (1) PEHLE answer display karo — ye kabhi fail nahi hona chahiye
    exprEl.textContent = exprStr;
    current = resultStr;
    previous = null; operator = null;
    overwrite = true; justEvaluated = true;
    updateDisplay();

    resultEl.classList.remove('pop');
    void resultEl.offsetWidth;
    resultEl.classList.add('pop');

    // (2) PHIR history me save karo — storage fail ho to bhi answer dikhta rahega
    addHistory(exprStr, resultStr);
}

function addHistory(expr, resultStr) {
    try {
        calcHistory.unshift({ expr, result: resultStr });
        calcHistory = calcHistory.slice(0, 12);
        store.set('calc-history', JSON.stringify(calcHistory));
        renderHistory();
    } catch (err) {
        /* history optional hai — kabhi bhi calculator ko block na kare */
    }
}

function backspace() {
    if (justEvaluated) { clearAll(); return; }
    if (overwrite) return;
    current = current.slice(0, -1);
    if (current === '' || current === '-') current = '0';
    updateDisplay();
}

function toggleSign() {
    if (current === '0') return;
    current = current.startsWith('-') ? current.slice(1) : '-' + current;
    overwrite = false;
    justEvaluated = false;
    updateDisplay();
}

function percent() {
    current = formatResult(parseFloat(current) / 100);
    overwrite = true;
    justEvaluated = false;
    updateDisplay();
}

/* ---------- dispatcher ---------- */
function handleKey(data) {
    if (error && data.action !== 'clear') clearAll();
    if (data.key !== undefined) { inputDigit(data.key); return; }
    switch (data.action) {
        case 'clear': clearAll(); break;
        case 'back': backspace(); break;
        case 'sign': toggleSign(); break;
        case 'percent': percent(); break;
        case 'op': setOperator(data.op); break;
        case 'equals': equals(); break;
    }
}

/* ---------- click + ripple ---------- */
function spawnRipple(btn, cx = null, cy = null) {
    const rect = btn.getBoundingClientRect();
    const d = Math.max(rect.width, rect.height) * 1.15;
    const x = (cx === null ? rect.left + rect.width / 2 : cx) - rect.left - d / 2;
    const y = (cy === null ? rect.top + rect.height / 2 : cy) - rect.top - d / 2;
    const span = document.createElement('span');
    span.className = 'ripple';
    span.style.width = span.style.height = d + 'px';
    span.style.left = x + 'px';
    span.style.top = y + 'px';
    btn.appendChild(span);
    setTimeout(() => span.remove(), 600);
}

keysEl.addEventListener('pointerdown', e => {
    const btn = e.target.closest('.key');
    if (btn) spawnRipple(btn, e.clientX, e.clientY);
});

keysEl.addEventListener('click', e => {
    const btn = e.target.closest('.key');
    if (btn) handleKey(btn.dataset);
});

/* ---------- keyboard support ---------- */
function flashKey(data) {
    const btn = [...keysEl.querySelectorAll('.key')].find(b => {
        if (data.key !== undefined) return b.dataset.key === data.key;
        if (data.action === 'op') return b.dataset.action === 'op' && b.dataset.op === data.op;
        return b.dataset.action === data.action;
    });
    if (!btn) return;
    btn.classList.add('pressed');
    spawnRipple(btn);
    setTimeout(() => btn.classList.remove('pressed'), 120);
}

document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' && !historyPanel.classList.contains('hidden')) {
        toggleHistory(false); return;
    }
    let data = null;
    if (/^[0-9]$/.test(e.key)) data = { key: e.key };
    else if (e.key === '.') data = { key: '.' };
    else if (e.key === '+') data = { action: 'op', op: '+' };
    else if (e.key === '-') data = { action: 'op', op: '−' };
    else if (e.key === '*' || e.key.toLowerCase() === 'x') data = { action: 'op', op: '×' };
    else if (e.key === '/') { e.preventDefault(); data = { action: 'op', op: '÷' }; }
    else if (e.key === '%') data = { action: 'percent' };
    else if (e.key === 'Enter' || e.key === '=') { e.preventDefault(); data = { action: 'equals' }; }
    else if (e.key === 'Backspace') { e.preventDefault(); data = { action: 'back' }; }
    else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') data = { action: 'clear' };
    if (data) { handleKey(data); flashKey(data); }
});

/* ---------- history ---------- */
function renderHistory() {
    historyListEl.replaceChildren();
    historyEmptyEl.style.display = calcHistory.length ? 'none' : '';
    for (const item of calcHistory) {
        const li = document.createElement('li');
        const e = document.createElement('span');
        e.className = 'h-expr'; e.textContent = item.expr;
        const r = document.createElement('span');
        r.className = 'h-res'; r.textContent = displayValue(item.result);
        li.append(e, r);
        li.addEventListener('click', () => {
            current = String(item.result);
            previous = null; operator = null;
            overwrite = true; justEvaluated = false; error = false;
            updateDisplay();
            toggleHistory(false);
        });
        historyListEl.append(li);
    }
}

function toggleHistory(show) {
    const open = show ?? historyPanel.classList.contains('hidden');
    historyPanel.classList.toggle('hidden', !open);
    historyBtn.classList.toggle('active', open);
}

historyBtn.addEventListener('click', e => { e.stopPropagation(); toggleHistory(); });
document.addEventListener('click', e => {
    if (!historyPanel.classList.contains('hidden') && !historyPanel.contains(e.target)) {
        toggleHistory(false);
    }
});
clearHistoryBtn.addEventListener('click', () => {
    calcHistory = [];
    store.set('calc-history', '[]');
    renderHistory();
});

/* ---------- theme ---------- */
function setTheme(t) {
    document.documentElement.dataset.theme = t;
    store.set('calc-theme', t);
    themeBtn.textContent = t === 'light' ? '🌙' : '☀️';
}
themeBtn.addEventListener('click', () =>
    setTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'));

/* ---------- init ---------- */
setTheme(store.get('calc-theme') || 'dark');
try { calcHistory = JSON.parse(store.get('calc-history') || '[]'); } catch { calcHistory = []; }
if (!Array.isArray(calcHistory)) calcHistory = [];
renderHistory();
updateDisplay();