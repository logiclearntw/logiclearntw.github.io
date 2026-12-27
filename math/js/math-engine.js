/**
 * 樂知學 高中數學（108 課綱）- 共用核心數學引擎 (math/js/math-engine.js)
 * 包含：KaTeX 渲染、精確分數/根式/複數/矩陣運算、安全數學式解析與等價判題、視覺數學鍵盤
 */

(function () {
    if (window.MathEngine) return;

    const KATEX_CSS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css';
    const KATEX_JS_URL = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js';
    let katexLoadPromise = null;

    // =========================================================
    // 1. KaTeX 動態載入與安全公式渲染
    // =========================================================
    function loadKaTeX() {
        if (window.katex) return Promise.resolve(window.katex);
        if (katexLoadPromise) return katexLoadPromise;

        katexLoadPromise = new Promise((resolve) => {
            if (!document.querySelector(`link[href="${KATEX_CSS_URL}"]`)) {
                const link = document.createElement('link');
                link.rel = 'stylesheet';
                link.href = KATEX_CSS_URL;
                document.head.appendChild(link);
            }

            if (document.querySelector(`script[src="${KATEX_JS_URL}"]`)) {
                const waitTimer = setInterval(() => {
                    if (window.katex) {
                        clearInterval(waitTimer);
                        resolve(window.katex);
                    }
                }, 40);
                setTimeout(() => { clearInterval(waitTimer); resolve(window.katex || null); }, 6000);
                return;
            }

            const script = document.createElement('script');
            script.src = KATEX_JS_URL;
            script.async = true;
            script.onload = () => resolve(window.katex || null);
            script.onerror = () => resolve(null);
            document.head.appendChild(script);
        });

        return katexLoadPromise;
    }

    function escapeHtml(text) {
        if (text === null || text === undefined) return '';
        return String(text)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function fallbackTexToText(tex) {
        return String(tex || '')
            .replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)')
            .replace(/\\sqrt\{([^{}]+)\}/g, '√($1)')
            .replace(/\\pi/g, 'π')
            .replace(/\\theta/g, 'θ')
            .replace(/\\cdot|\\times/g, '×')
            .replace(/\\div/g, '÷')
            .replace(/\\le/g, '≤')
            .replace(/\\ge/g, '≥')
            .replace(/\\neq/g, '≠')
            .replace(/\\infty/g, '∞')
            .replace(/\\vec\{([^{}]+)\}/g, '$1⃗');
    }

    function renderTexString(tex, displayMode = false) {
        const cleanTex = String(tex || '').trim();
        if (!cleanTex) return '';
        if (window.katex) {
            try {
                return window.katex.renderToString(cleanTex, {
                    displayMode,
                    throwOnError: false,
                    strict: false
                });
            } catch (e) {
                return `<code>${escapeHtml(fallbackTexToText(cleanTex))}</code>`;
            }
        }
        return `<code class="math-tex-fallback">${escapeHtml(fallbackTexToText(cleanTex))}</code>`;
    }

    /**
     * 將含有 $...$、$$...$$ 與基礎 Markdown 的教科書文字轉為安全 HTML
     */
    function richTextToHtml(rawText) {
        if (!rawText) return '';
        let text = String(rawText).replace(/\r\n/g, '\n');

        const mathTokens = [];
        const saveMath = (tex, displayMode) => {
            const idx = mathTokens.length;
            mathTokens.push(renderTexString(tex, displayMode));
            return `@@MATHTEX_${idx}@@`;
        };

        // 先抽取區塊 $$...$$
        text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex) => {
            return `<div class="math-display-block">${saveMath(tex, true)}</div>`;
        });

        // 抽取行內 $...$
        text = text.replace(/\$([^$\n]+?)\$/g, (_, tex) => saveMath(tex, false));

        // 轉義一般文字，再處理課本內文標記
        text = escapeHtml(text);
        text = text.replace(/\*\*(.*?)\*\*/g, '<strong class="math-bold">$1</strong>');
        text = text.replace(/==(.*?)==/g, '<mark class="math-hl">$1</mark>');
        text = text.replace(/`([^`]+)`/g, '<code class="math-inline-code">$1</code>');
        text = text.replace(/\n/g, '<br>');

        // 還原數學公式 HTML
        text = text.replace(/@@MATHTEX_(\d+)@@/g, (_, idx) => mathTokens[Number(idx)] || '');
        return text;
    }

    async function renderInto(el, rawText) {
        if (!el) return;
        await loadKaTeX();
        el.innerHTML = richTextToHtml(rawText);
    }

    // =========================================================
    // 2. 基礎數論與精確分數類別 (Frac)
    // =========================================================
    function gcd(a, b) {
        a = Math.abs(Math.round(a));
        b = Math.abs(Math.round(b));
        while (b !== 0) {
            const t = a % b;
            a = b;
            b = t;
        }
        return a || 1;
    }

    function lcm(a, b) {
        if (a === 0 || b === 0) return 0;
        return Math.abs(a * b) / gcd(a, b);
    }

    class Frac {
        constructor(n, d = 1) {
            if (n instanceof Frac) {
                this.n = n.n;
                this.d = n.d;
                return;
            }
            if (typeof n === 'string') {
                const s = n.trim();
                if (s.includes('/')) {
                    const parts = s.split('/');
                    n = Number(parts[0]);
                    d = Number(parts[1]);
                } else {
                    n = Number(s);
                }
            }
            if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
                throw new Error('無效的分數數值');
            }
            // 若傳入有限小數，轉為分數
            if (!Number.isInteger(n) || !Number.isInteger(d)) {
                const scale = 1e6;
                n = Math.round(n * scale);
                d = Math.round(d * scale);
            }
            if (d < 0) {
                n = -n;
                d = -d;
            }
            if (n === 0) {
                this.n = 0;
                this.d = 1;
            } else {
                const g = gcd(n, d);
                this.n = n / g;
                this.d = d / g;
            }
        }

        static of(v, d = 1) {
            return v instanceof Frac ? v : new Frac(v, d);
        }

        isZero() { return this.n === 0; }
        isOne() { return this.n === 1 && this.d === 1; }
        isNegOne() { return this.n === -1 && this.d === 1; }
        isInt() { return this.d === 1; }
        sign() { return this.n > 0 ? 1 : (this.n < 0 ? -1 : 0); }

        add(other) {
            const o = Frac.of(other);
            return new Frac(this.n * o.d + o.n * this.d, this.d * o.d);
        }

        sub(other) {
            const o = Frac.of(other);
            return new Frac(this.n * o.d - o.n * this.d, this.d * o.d);
        }

        mul(other) {
            const o = Frac.of(other);
            return new Frac(this.n * o.n, this.d * o.d);
        }

        div(other) {
            const o = Frac.of(other);
            if (o.n === 0) throw new Error('除數不可為 0');
            return new Frac(this.n * o.d, this.d * o.n);
        }

        neg() { return new Frac(-this.n, this.d); }
        abs() { return new Frac(Math.abs(this.n), this.d); }

        pow(k) {
            if (!Number.isInteger(k)) throw new Error('次方須為整數');
            if (k === 0) return new Frac(1, 1);
            if (k < 0) return new Frac(Math.pow(this.d, -k), Math.pow(this.n, -k));
            return new Frac(Math.pow(this.n, k), Math.pow(this.d, k));
        }

        eq(other) {
            const o = Frac.of(other);
            return this.n === o.n && this.d === o.d;
        }

        cmp(other) {
            const o = Frac.of(other);
            const diff = this.n * o.d - o.n * this.d;
            return diff > 0 ? 1 : (diff < 0 ? -1 : 0);
        }

        toNumber() { return this.n / this.d; }

        toPlain() {
            return this.d === 1 ? String(this.n) : `${this.n}/${this.d}`;
        }

        toTex(showPlus = false) {
            const prefix = (showPlus && this.n > 0) ? '+' : '';
            if (this.d === 1) return `${prefix}${this.n}`;
            const sign = this.n < 0 ? '-' : prefix;
            return `${sign}\\frac{${Math.abs(this.n)}}{${this.d}}`;
        }

        toTermTex(varSymbol, isFirst = false) {
            if (this.n === 0) return '';
            const sign = this.n < 0 ? '-' : (isFirst ? '' : '+');
            const absF = this.abs();
            if (!varSymbol) return `${sign}${absF.toTex(false)}`;
            if (absF.isOne()) return `${sign}${varSymbol}`;
            return `${sign}${absF.toTex(false)}${varSymbol}`;
        }
    }

    // =========================================================
    // 3. 最簡根式與二次根號數 (Radical)
    // =========================================================
    function simplifySqrt(n) {
        n = Math.round(n);
        if (n < 0) throw new Error('根號內不可為負數');
        if (n === 0) return { out: 0, inside: 0 };
        let out = 1;
        let inside = n;
        for (let f = 2; f * f <= inside; f++) {
            while (inside % (f * f) === 0) {
                out *= f;
                inside /= (f * f);
            }
        }
        return { out, inside };
    }

    /**
     * 表示精確的 (p + q * sqrt(rad)) / d 形式（p, q, d 為整數，rad >= 0 無平方因子）
     */
    class Radical {
        constructor(p = 0, q = 0, rad = 1, d = 1) {
            if (d === 0) throw new Error('分母不可為 0');
            if (d < 0) { p = -p; q = -q; d = -d; }

            if (q === 0 || rad === 0) {
                q = 0;
                rad = 1;
            } else {
                const s = simplifySqrt(rad);
                q *= s.out;
                rad = s.inside;
                if (rad === 1) {
                    p += q;
                    q = 0;
                }
            }

            if (p === 0 && q === 0) {
                this.p = 0; this.q = 0; this.rad = 1; this.d = 1;
                return;
            }

            let g = Math.abs(d);
            if (p !== 0) g = gcd(g, p);
            if (q !== 0) g = gcd(g, q);
            this.p = p / g;
            this.q = q / g;
            this.rad = rad;
            this.d = d / g;
        }

        static single(coeff, rad, den = 1) {
            return new Radical(0, coeff, rad, den);
        }

        toNumber() {
            return (this.p + this.q * Math.sqrt(this.rad)) / this.d;
        }

        toTex() {
            if (this.p === 0 && this.q === 0) return '0';
            if (this.q === 0) return new Frac(this.p, this.d).toTex();

            let numTex = '';
            if (this.p !== 0) numTex += `${this.p}`;
            const qSign = this.q > 0 ? (this.p !== 0 ? '+' : '') : '-';
            const absQ = Math.abs(this.q);
            const qCoef = absQ === 1 ? '' : `${absQ}`;
            numTex += `${qSign}${qCoef}\\sqrt{${this.rad}}`;

            if (this.d === 1) return numTex;

            // 若無常數項 p，將負號提到分數前
            if (this.p === 0 && this.q < 0) {
                const absPart = `${absQ === 1 ? '' : absQ}\\sqrt{${this.rad}}`;
                return `-\\frac{${absPart}}{${this.d}}`;
            }
            return `\\frac{${numTex}}{${this.d}}`;
        }

        toPlain() {
            if (this.p === 0 && this.q === 0) return '0';
            if (this.q === 0) return new Frac(this.p, this.d).toPlain();
            let num = '';
            if (this.p !== 0) num += `${this.p}`;
            const qSign = this.q > 0 ? (this.p !== 0 ? '+' : '') : '-';
            const absQ = Math.abs(this.q);
            num += `${qSign}${absQ === 1 ? '' : absQ}sqrt(${this.rad})`;
            if (this.d === 1) return num;
            return this.p === 0 ? `${num}/${this.d}` : `(${num})/${this.d}`;
        }
    }

    // =========================================================
    // 4. 複數與矩陣精確類別 (Complex, Matrix)
    // =========================================================
    class Complex {
        constructor(re = 0, im = 0) {
            this.re = Frac.of(re);
            this.im = Frac.of(im);
        }

        add(o) { return new Complex(this.re.add(o.re), this.im.add(o.im)); }
        sub(o) { return new Complex(this.re.sub(o.re), this.im.sub(o.im)); }
        mul(o) {
            return new Complex(
                this.re.mul(o.re).sub(this.im.mul(o.im)),
                this.re.mul(o.im).add(this.im.mul(o.re))
            );
        }
        div(o) {
            const denom = o.re.mul(o.re).add(o.im.mul(o.im));
            return new Complex(
                this.re.mul(o.re).add(this.im.mul(o.im)).div(denom),
                this.im.mul(o.re).sub(this.re.mul(o.im)).div(denom)
            );
        }
        absSq() { return this.re.mul(this.re).add(this.im.mul(this.im)); }
        abs() { return Math.sqrt(this.absSq().toNumber()); }
        argDeg() {
            const rad = Math.atan2(this.im.toNumber(), this.re.toNumber());
            const deg = (rad * 180) / Math.PI;
            return deg < 0 ? deg + 360 : deg;
        }
        toTex() {
            if (this.re.isZero() && this.im.isZero()) return '0';
            if (this.im.isZero()) return this.re.toTex();
            if (this.re.isZero()) return this.im.toTermTex('i', true);
            return `${this.re.toTex()}${this.im.toTermTex('i', false)}`;
        }
    }

    class Matrix {
        constructor(rows) {
            this.rows = rows.map(r => r.map(v => Frac.of(v)));
            this.rCount = this.rows.length;
            this.cCount = this.rows[0] ? this.rows[0].length : 0;
        }

        mul(other) {
            if (this.cCount !== other.rCount) throw new Error('矩陣維度不相容');
            const out = [];
            for (let i = 0; i < this.rCount; i++) {
                const row = [];
                for (let j = 0; j < other.cCount; j++) {
                    let sum = new Frac(0);
                    for (let k = 0; k < this.cCount; k++) {
                        sum = sum.add(this.rows[i][k].mul(other.rows[k][j]));
                    }
                    row.push(sum);
                }
                out.push(row);
            }
            return new Matrix(out);
        }

        det() {
            const m = this.rows;
            if (this.rCount === 2 && this.cCount === 2) {
                return m[0][0].mul(m[1][1]).sub(m[0][1].mul(m[1][0]));
            }
            if (this.rCount === 3 && this.cCount === 3) {
                const t1 = m[0][0].mul(m[1][1].mul(m[2][2]).sub(m[1][2].mul(m[2][1])));
                const t2 = m[0][1].mul(m[1][0].mul(m[2][2]).sub(m[1][2].mul(m[2][0])));
                const t3 = m[0][2].mul(m[1][0].mul(m[2][1]).sub(m[1][1].mul(m[2][0])));
                return t1.sub(t2).add(t3);
            }
            throw new Error('僅支援 2×2 與 3×3 行列式');
        }

        inv2x2() {
            if (this.rCount !== 2 || this.cCount !== 2) throw new Error('僅支援 2×2 反方陣');
            const d = this.det();
            if (d.isZero()) return null;
            const m = this.rows;
            return new Matrix([
                [m[1][1].div(d), m[0][1].neg().div(d)],
                [m[1][0].neg().div(d), m[0][0].div(d)]
            ]);
        }

        toTex() {
            const body = this.rows
                .map(r => r.map(v => v.toTex()).join(' & '))
                .join(' \\\\ ');
            return `\\begin{bmatrix} ${body} \\end{bmatrix}`;
        }
    }

    /**
     * 將高次到常數次係數陣列 [a_n, ..., a_1, a_0] 轉為標準課本多項式 LaTeX
     */
    function formatPolyTex(coeffs, varName = 'x') {
        const deg = coeffs.length - 1;
        let out = '';
        coeffs.forEach((rawC, idx) => {
            const c = Frac.of(rawC);
            if (c.isZero()) return;
            const p = deg - idx;
            const isFirst = out === '';
            if (p === 0) {
                out += c.toTermTex('', isFirst);
            } else if (p === 1) {
                out += c.toTermTex(varName, isFirst);
            } else {
                out += c.toTermTex(`${varName}^{${p}}`, isFirst);
            }
        });
        return out || '0';
    }

    // =========================================================
    // 5. 安全遞迴下降數學式解析器 (Zero eval / XSS-safe)
    // =========================================================
    const FUNC_NAMES = new Set(['sqrt', 'abs', 'sin', 'cos', 'tan', 'log', 'ln', 'exp']);
    const CONST_MAP = { pi: Math.PI, e: Math.E };

    function normalizeMathInput(raw) {
        let s = String(raw || '').trim();
        if (!s) return '';

        // 轉換全形字元與常用符號
        s = s
            .replace(/[−–—]/g, '-')
            .replace(/[×·]/g, '*')
            .replace(/÷/g, '/')
            .replace(/（/g, '(')
            .replace(/）/g, ')')
            .replace(/，/g, ',')
            .replace(/＝/g, '=')
            .replace(/²/g, '^2')
            .replace(/³/g, '^3')
            .replace(/π/g, 'pi')
            .replace(/√\s*\(/g, 'sqrt(')
            .replace(/√\s*([0-9a-zA-Z]+)/g, 'sqrt($1)');

        // 相容常見 LaTeX 寫法
        for (let i = 0; i < 4; i++) {
            s = s.replace(/\\frac\s*\{([^{}]+)\}\s*\{([^{}]+)\}/g, '(($1)/($2))');
        }
        s = s
            .replace(/\\sqrt\s*\{([^{}]+)\}/g, 'sqrt($1)')
            .replace(/\\pi/g, 'pi')
            .replace(/\\cdot|\\times/g, '*')
            .replace(/\\div/g, '/')
            .replace(/\\left|\\right/g, '')
            .replace(/\{/g, '(')
            .replace(/\}/g, ')');

        return s;
    }

    function tokenizeMath(exprStr) {
        const s = normalizeMathInput(exprStr).replace(/\s+/g, '');
        if (!s) return [];

        const tokens = [];
        let i = 0;

        while (i < s.length) {
            const ch = s[i];

            if (/\d|\./.test(ch)) {
                let num = '';
                let dotCount = 0;
                while (i < s.length && (/\d/.test(s[i]) || s[i] === '.')) {
                    if (s[i] === '.') dotCount++;
                    if (dotCount > 1) throw new Error('數字格式有誤');
                    num += s[i];
                    i++;
                }
                tokens.push({ type: 'NUM', value: parseFloat(num) });
                continue;
            }

            if (/[a-zA-Z]/.test(ch)) {
                // 優先匹配多字元函數或常數 (sqrt, sin, cos, tan, log, ln, abs, exp, pi)
                const rest = s.slice(i);
                const lowerRest = rest.toLowerCase();

                let matchedFunc = null;
                for (const fn of FUNC_NAMES) {
                    if (lowerRest.startsWith(fn) && rest[fn.length] === '(') {
                        matchedFunc = fn;
                        break;
                    }
                }
                if (matchedFunc) {
                    tokens.push({ type: 'FUNC', value: matchedFunc });
                    i += matchedFunc.length;
                    continue;
                }

                if (lowerRest.startsWith('pi') && (rest.length === 2 || !/[a-zA-Z]/.test(rest[2]))) {
                    tokens.push({ type: 'NUM', value: Math.PI });
                    i += 2;
                    continue;
                }

                if (ch === 'e' && (i + 1 >= s.length || !/[a-zA-Z]/.test(s[i + 1]))) {
                    tokens.push({ type: 'NUM', value: Math.E });
                    i++;
                    continue;
                }

                // 單字母變數 (支援相連如 xy 拆為 x * y)
                tokens.push({ type: 'VAR', value: ch });
                i++;
                continue;
            }

            if ('+-*/^()|'.includes(ch)) {
                const map = {
                    '+': 'OP', '-': 'OP', '*': 'OP', '/': 'OP', '^': 'OP',
                    '(': 'LPAREN', ')': 'RPAREN', '|': 'PIPE'
                };
                tokens.push({ type: map[ch], value: ch });
                i++;
                continue;
            }

            throw new Error(`無法辨識的數學符號：${ch}`);
        }

        // 自動補入隱含乘號 (*)
        const withMul = [];
        const isValEnd = t => t && (t.type === 'NUM' || t.type === 'VAR' || t.type === 'RPAREN' || t.type === 'CLOSE_PIPE');
        const isValStart = t => t && (t.type === 'NUM' || t.type === 'VAR' || t.type === 'FUNC' || t.type === 'LPAREN' || t.type === 'OPEN_PIPE');

        // 先分辨 PIPE 是開還是關
        let pipeStack = 0;
        for (let idx = 0; idx < tokens.length; idx++) {
            const t = tokens[idx];
            if (t.type === 'PIPE') {
                const prev = tokens[idx - 1];
                const shouldOpen = !prev || prev.type === 'OP' || prev.type === 'LPAREN' || prev.type === 'OPEN_PIPE' || prev.type === 'FUNC';
                if (shouldOpen || pipeStack === 0) {
                    t.type = 'OPEN_PIPE';
                    pipeStack++;
                } else {
                    t.type = 'CLOSE_PIPE';
                    pipeStack--;
                }
            }
        }
        if (pipeStack !== 0) throw new Error('絕對值符號 | 未成對閉合');

        for (let idx = 0; idx < tokens.length; idx++) {
            const cur = tokens[idx];
            const prev = withMul[withMul.length - 1];
            if (isValEnd(prev) && isValStart(cur)) {
                withMul.push({ type: 'OP', value: '*' });
            }
            withMul.push(cur);
        }

        return withMul;
    }

    function compileMathExpr(exprStr) {
        const tokens = tokenizeMath(exprStr);
        if (tokens.length === 0) throw new Error('請輸入數學式');
        let pos = 0;

        const peek = () => tokens[pos];
        const consume = () => tokens[pos++];

        function parseExpr() {
            let left = parseTerm();
            while (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
                const op = consume().value;
                const right = parseTerm();
                const prev = left;
                left = op === '+' ? (env) => prev(env) + right(env) : (env) => prev(env) - right(env);
            }
            return left;
        }

        function parseTerm() {
            let left = parseUnary();
            while (peek() && peek().type === 'OP' && (peek().value === '*' || peek().value === '/')) {
                const op = consume().value;
                const right = parseUnary();
                const prev = left;
                left = op === '*' ? (env) => prev(env) * right(env) : (env) => prev(env) / right(env);
            }
            return left;
        }

        function parseUnary() {
            if (peek() && peek().type === 'OP' && (peek().value === '+' || peek().value === '-')) {
                const op = consume().value;
                const inner = parseUnary();
                return op === '-' ? (env) => -inner(env) : inner;
            }
            return parsePower();
        }

        function parsePower() {
            let base = parsePrimary();
            if (peek() && peek().type === 'OP' && peek().value === '^') {
                consume();
                const exp = parseUnary();
                const prev = base;
                return (env) => Math.pow(prev(env), exp(env));
            }
            return base;
        }

        function parsePrimary() {
            const t = peek();
            if (!t) throw new Error('數學式不完整');

            if (t.type === 'NUM') {
                consume();
                const val = t.value;
                return () => val;
            }

            if (t.type === 'VAR') {
                consume();
                const name = t.value;
                return (env) => {
                    if (env && Object.prototype.hasOwnProperty.call(env, name)) return env[name];
                    if (Object.prototype.hasOwnProperty.call(CONST_MAP, name)) return CONST_MAP[name];
                    throw new Error(`未定義的變數：${name}`);
                };
            }

            if (t.type === 'FUNC') {
                const fn = consume().value;
                if (!peek() || peek().type !== 'LPAREN') throw new Error(`函數 ${fn} 缺少括號`);
                consume();
                const arg = parseExpr();
                if (!peek() || peek().type !== 'RPAREN') throw new Error(`函數 ${fn} 括號未閉合`);
                consume();
                return (env) => {
                    const v = arg(env);
                    if (fn === 'sqrt') return Math.sqrt(v);
                    if (fn === 'abs') return Math.abs(v);
                    if (fn === 'sin') return Math.sin(v);
                    if (fn === 'cos') return Math.cos(v);
                    if (fn === 'tan') return Math.tan(v);
                    if (fn === 'log') return Math.log10(v);
                    if (fn === 'ln') return Math.log(v);
                    if (fn === 'exp') return Math.exp(v);
                    return NaN;
                };
            }

            if (t.type === 'LPAREN') {
                consume();
                const inner = parseExpr();
                if (!peek() || peek().type !== 'RPAREN') throw new Error('括號未成對閉合');
                consume();
                return inner;
            }

            if (t.type === 'OPEN_PIPE') {
                consume();
                const inner = parseExpr();
                if (!peek() || peek().type !== 'CLOSE_PIPE') throw new Error('絕對值符號未成對閉合');
                consume();
                return (env) => Math.abs(inner(env));
            }

            throw new Error(`語法錯誤：未預期的符號「${t.value}」`);
        }

        const fn = parseExpr();
        if (pos < tokens.length) throw new Error(`多餘的符號「${tokens[pos].value}」`);
        return fn;
    }

    function evalNumeric(exprStr) {
        const fn = compileMathExpr(exprStr);
        const val = fn({});
        if (!Number.isFinite(val)) throw new Error('計算結果無意義（如除以零或負數開根號）');
        return val;
    }

    // =========================================================
    // 6. 數學輸入即時轉 LaTeX 預覽 & 多模式等價判題器
    // =========================================================
    function inputToPreviewTex(raw) {
        const s = normalizeMathInput(raw);
        if (!s) return '';
        let tex = s
            .replace(/sqrt\(([^()]+)\)/g, '\\sqrt{$1}')
            .replace(/abs\(([^()]+)\)/g, '|$1|')
            .replace(/\bpi\b/g, '\\pi ')
            .replace(/\*/g, ' \\cdot ')
            .replace(/(-?\d+[a-zA-Z]*|\([^()]+\))\/(-?\d+[a-zA-Z]*|\([^()]+\))/g, (_, a, b) => {
                const ca = a.startsWith('(') && a.endsWith(')') ? a.slice(1, -1) : a;
                const cb = b.startsWith('(') && b.endsWith(')') ? b.slice(1, -1) : b;
                return `\\frac{${ca}}{${cb}}`;
            })
            .replace(/\^(\([^()]+\)|-?\d+|[a-zA-Z])/g, (_, p) => {
                const cp = p.startsWith('(') && p.endsWith(')') ? p.slice(1, -1) : p;
                return `^{${cp}}`;
            });
        return tex;
    }

    const TEST_SAMPLE_POINTS = [
        { x: 1.37, y: 2.13, z: -0.71, t: 1.19, n: 3, k: 2, a: 1.5, b: -2.2 },
        { x: -2.41, y: 0.87, z: 1.63, t: -1.45, n: 5, k: 4, a: -1.1, b: 3.4 },
        { x: 0.63, y: -1.94, z: 2.27, t: 0.55, n: 7, k: 3, a: 2.3, b: 0.9 },
        { x: 3.18, y: 1.05, z: -1.88, t: 2.04, n: 4, k: 5, a: 0.7, b: -1.6 }
    ];

    function checkNumericEquivalence(userStr, expectedStr, requireExact = false) {
        const userVal = evalNumeric(userStr);
        const expVal = evalNumeric(expectedStr);
        const tol = 1e-4;

        if (Math.abs(userVal - expVal) <= tol) {
            if (requireExact && /^\s*-?\d*\.\d+\s*$/.test(userStr.trim()) && /[\/]|sqrt|pi/.test(normalizeMathInput(expectedStr))) {
                return {
                    correct: false,
                    partialHint: '近似數值正確，但本題要求以「最簡分數或根式／π」作答，請勿四捨五入為小數。'
                };
            }
            return { correct: true, partialHint: null };
        }
        return { correct: false, partialHint: null };
    }

    function checkExprEquivalence(userStr, expectedStr) {
        const fUser = compileMathExpr(userStr);
        const fExp = compileMathExpr(expectedStr);
        let validSamples = 0;

        for (const env of TEST_SAMPLE_POINTS) {
            const v1 = fUser(env);
            const v2 = fExp(env);
            if (!Number.isFinite(v1) || !Number.isFinite(v2)) continue;
            validSamples++;
            if (Math.abs(v1 - v2) > 1e-4) {
                return { correct: false, partialHint: null };
            }
        }
        return { correct: validSamples > 0, partialHint: null };
    }

    function parseEquationToResidualFn(eqStr) {
        const cleaned = normalizeMathInput(eqStr);
        const parts = cleaned.split('=');
        if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
            throw new Error('方程式必須包含一個等號（=），例如：2x - y = 3');
        }
        const fL = compileMathExpr(parts[0]);
        const fR = compileMathExpr(parts[1]);
        return (env) => fL(env) - fR(env);
    }

    /**
     * 方程式等價判定：支援 ax+by=c、y=mx+k、kx-ky=kc 等比例縮放與移項等價
     */
    function checkEquationEquivalence(userStr, expectedStr) {
        const resUser = parseEquationToResidualFn(userStr);
        const resExp = parseEquationToResidualFn(expectedStr);

        let ratio = null;
        let checked = 0;

        for (const env of TEST_SAMPLE_POINTS) {
            const u = resUser(env);
            const e = resExp(env);
            if (!Number.isFinite(u) || !Number.isFinite(e)) continue;
            checked++;

            if (Math.abs(e) < 1e-6) {
                if (Math.abs(u) > 1e-4) return { correct: false, partialHint: null };
            } else {
                const r = u / e;
                if (Math.abs(r) < 1e-6) return { correct: false, partialHint: null };
                if (ratio === null) ratio = r;
                else if (Math.abs(r - ratio) > 1e-3 * Math.max(1, Math.abs(ratio))) {
                    return { correct: false, partialHint: null };
                }
            }
        }
        return { correct: checked >= 2 && ratio !== null, partialHint: null };
    }

    function splitTupleItems(raw) {
        let s = normalizeMathInput(raw);
        if (s.startsWith('(') && s.endsWith(')')) s = s.slice(1, -1);
        return s.split(',').map(x => x.trim()).filter(Boolean);
    }

    /**
     * 全方位數學判題進入點
     * expectedSpec:
     *   { mode: 'numeric' | 'expr' | 'equation' | 'tuple' | 'set' | 'choice', answer: any, requireExact?: boolean }
     */
    function checkAnswer(userRaw, expectedSpec) {
        const raw = String(userRaw ?? '').trim();
        if (!raw) {
            return { correct: false, partialHint: '請先輸入您的答案後再送出。' };
        }

        const mode = expectedSpec?.mode || 'numeric';
        const target = expectedSpec?.answer;

        try {
            if (mode === 'choice') {
                return { correct: raw === String(target), partialHint: null };
            }

            if (mode === 'numeric') {
                return checkNumericEquivalence(raw, String(target), Boolean(expectedSpec.requireExact));
            }

            if (mode === 'expr') {
                return checkExprEquivalence(raw, String(target));
            }

            if (mode === 'equation') {
                return checkEquationEquivalence(raw, String(target));
            }

            if (mode === 'tuple' || mode === 'set') {
                const userItems = splitTupleItems(raw);
                const expItems = Array.isArray(target) ? target.map(String) : splitTupleItems(String(target));
                if (userItems.length !== expItems.length) {
                    return {
                        correct: false,
                        partialHint: `答案應包含 ${expItems.length} 個數值（請以逗號「,」分隔）。`
                    };
                }

                if (mode === 'tuple') {
                    for (let i = 0; i < expItems.length; i++) {
                        const r = checkNumericEquivalence(userItems[i], expItems[i], Boolean(expectedSpec.requireExact));
                        if (!r.correct) return r;
                    }
                    return { correct: true, partialHint: null };
                } else {
                    const remaining = [...expItems];
                    for (const uItem of userItems) {
                        let matchedIdx = -1;
                        for (let j = 0; j < remaining.length; j++) {
                            if (checkNumericEquivalence(uItem, remaining[j], false).correct) {
                                matchedIdx = j;
                                break;
                            }
                        }
                        if (matchedIdx === -1) return { correct: false, partialHint: null };
                        remaining.splice(matchedIdx, 1);
                    }
                    return { correct: true, partialHint: null };
                }
            }

            return checkNumericEquivalence(raw, String(target));
        } catch (err) {
            return {
                correct: false,
                partialHint: err.message || '數學式格式有誤，請檢查括號與運算符號。'
            };
        }
    }

    // =========================================================
    // 7. 視覺數學虛擬鍵盤 (Keypad)
    // =========================================================
    const KEYPAD_KEYS = [
        { label: '分數 a/b', insert: '/', title: '分數線' },
        { label: '√', insert: 'sqrt()', offset: -1, title: '平方根' },
        { label: 'xⁿ', insert: '^', title: '次方' },
        { label: '|x|', insert: '||', offset: -1, title: '絕對值' },
        { label: 'π', insert: 'pi', title: '圓周率' },
        { label: 'x', insert: 'x', title: '變數 x' },
        { label: 'y', insert: 'y', title: '變數 y' },
        { label: '(', insert: '(', title: '左括號' },
        { label: ')', insert: ')', title: '右括號' },
        { label: '=', insert: '=', title: '等號' },
        { label: ',', insert: ', ', title: '分隔多個解' },
        { label: '清除', action: 'clear', title: '清空輸入框' }
    ];

    function injectKeypadStyles() {
        if (document.getElementById('math-engine-keypad-styles')) return;
        const style = document.createElement('style');
        style.id = 'math-engine-keypad-styles';
        style.textContent = `
            .math-keypad-wrap {
                margin-top: 8px;
                display: flex;
                flex-direction: column;
                gap: 8px;
            }
            .math-live-preview {
                min-height: 32px;
                padding: 6px 12px;
                border-radius: 9px;
                background: #f8fafc;
                border: 1px solid #e3e8ed;
                font-size: 13.5px;
                color: #263238;
                display: flex;
                align-items: center;
                gap: 8px;
                overflow-x: auto;
            }
            .math-live-preview-label {
                font-size: 11px;
                font-weight: 800;
                color: #8a969e;
                flex-shrink: 0;
            }
            .math-keypad-bar {
                display: flex;
                flex-wrap: wrap;
                gap: 5px;
            }
            .btn-math-key {
                padding: 5px 10px;
                border-radius: 7px;
                border: 1px solid #e3e8ed;
                background: #ffffff;
                color: #263238;
                font-size: 12.5px;
                font-weight: 750;
                cursor: pointer;
                transition: all 140ms ease;
                user-select: none;
            }
            .btn-math-key:hover {
                border-color: #0b76d1;
                background: #eaf5ff;
                color: #0b76d1;
            }
            .btn-math-key.is-clear {
                margin-left: auto;
                color: #60717d;
                background: #f8fafc;
            }
            .btn-math-key.is-clear:hover {
                border-color: #fecaca;
                background: #fff1ef;
                color: #d95c5c;
            }
        `;
        document.head.appendChild(style);
    }

    function attachKeypad(inputEl, mountTargetEl, onChangeCb = null) {
        if (!inputEl || !mountTargetEl) return;
        injectKeypadStyles();

        const wrap = document.createElement('div');
        wrap.className = 'math-keypad-wrap';

        const preview = document.createElement('div');
        preview.className = 'math-live-preview';
        preview.innerHTML = `<span class="math-live-preview-label">式子預覽</span><span class="math-live-preview-val" style="color:#8a969e;">尚未輸入</span>`;

        const bar = document.createElement('div');
        bar.className = 'math-keypad-bar';

        const updatePreview = async () => {
            const valEl = preview.querySelector('.math-live-preview-val');
            const raw = inputEl.value.trim();
            if (!raw) {
                valEl.innerHTML = '尚未輸入';
                valEl.style.color = '#8a969e';
                return;
            }
            valEl.style.color = '#263238';
            await loadKaTeX();
            valEl.innerHTML = renderTexString(inputToPreviewTex(raw), false);
        };

        KEYPAD_KEYS.forEach(k => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `btn-math-key ${k.action === 'clear' ? 'is-clear' : ''}`;
            btn.textContent = k.label;
            btn.title = k.title || '';
            btn.onmousedown = (e) => e.preventDefault();
            btn.onclick = () => {
                if (k.action === 'clear') {
                    inputEl.value = '';
                } else {
                    const start = inputEl.selectionStart ?? inputEl.value.length;
                    const end = inputEl.selectionEnd ?? inputEl.value.length;
                    const val = inputEl.value;
                    inputEl.value = val.slice(0, start) + k.insert + val.slice(end);
                    const caret = start + k.insert.length + (k.offset || 0);
                    inputEl.focus();
                    inputEl.setSelectionRange(caret, caret);
                }
                updatePreview();
                if (onChangeCb) onChangeCb(inputEl.value);
            };
            bar.appendChild(btn);
        });

        inputEl.addEventListener('input', () => {
            updatePreview();
            if (onChangeCb) onChangeCb(inputEl.value);
        });

        wrap.appendChild(preview);
        wrap.appendChild(bar);
        mountTargetEl.innerHTML = '';
        mountTargetEl.appendChild(wrap);
        updatePreview();

        return { updatePreview };
    }

    // 匯出全域 API
    window.MathEngine = {
        loadKaTeX,
        escapeHtml,
        renderTexString,
        richTextToHtml,
        renderInto,
        gcd,
        lcm,
        Frac,
        simplifySqrt,
        Radical,
        Complex,
        Matrix,
        formatPolyTex,
        normalizeMathInput,
        compileMathExpr,
        evalNumeric,
        inputToPreviewTex,
        checkAnswer,
        attachKeypad
    };
})();