/**
 * 樂知學 高中數學（108 課綱）- 參數化題型與診斷引擎 (math/js/math-problems.js)
 * 依賴：math/js/math-engine.js (window.MathEngine)
 */

(function () {
    if (window.MathProblems) return;

    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function pick(arr) {
        return arr[Math.floor(Math.random() * arr.length)];
    }

    function randNonZero(min, max) {
        let v = 0;
        while (v === 0) v = randInt(min, max);
        return v;
    }

    function getE() {
        if (!window.MathEngine) throw new Error('MathEngine 尚未載入');
        return window.MathEngine;
    }

    const GENERATORS = {
        // =========================================================
        // 一、高一上（數學 1）：數與式、直線與圓、多項式
        // =========================================================
        abs_eq: {
            grade: 10, track: 'required', title: '絕對值一次方程式',
            run: () => {
                const { Frac } = getE();
                const a = pick([1, 2, 3]);
                const b = randNonZero(-7, 7);
                const c = randInt(2, 9);
                const r1 = new Frac(c - b, a);
                const r2 = new Frac(-c - b, a);
                const bTex = b >= 0 ? `+ ${b}` : `- ${Math.abs(b)}`;
                const aTex = a === 1 ? '' : String(a);

                return {
                    topicLabel: '高一｜數與式',
                    prompt: `解絕對值方程式 $${a === 1 ? '' : a}|x|${''}$? 更正：解方程式 $|${aTex}x ${bTex}| = ${c}$，求所有實數解 $x$（多解請以逗號分隔）。`.replace(/\$\|x\|\$\? 更正：/, ''),
                    hint: `去掉絕對值符號時，右式可為正或負：$${aTex}x ${bTex} = ${c}$ 或 $${aTex}x ${bTex} = -${c}$。`,
                    solutionSteps: [
                        { title: '拆解絕對值', tex: `${aTex}x ${bTex} = ${c} \\quad \\text{或} \\quad ${aTex}x ${bTex} = -${c}`, note: '絕對值表示到原點距離，因此內部可正可負。' },
                        { title: '分別求解', tex: `x = ${r1.toTex()} \\quad \\text{或} \\quad x = ${r2.toTex()}`, note: '移項並除以係數即得兩解。' }
                    ],
                    answerSpec: { mode: 'set', answer: [r1.toPlain(), r2.toPlain()] },
                    displayAnswerTex: `${r1.toTex()},\\; ${r2.toTex()}`,
                    diagnose: (raw) => {
                        const E = getE();
                        try {
                            const v = E.evalNumeric(raw);
                            if (Math.abs(v - r1.toNumber()) < 1e-4 || Math.abs(v - r2.toNumber()) < 1e-4) {
                                return '你只寫出了其中一個解！別忘了絕對值內部也可能是負數（需寫兩解並以逗號分隔）。';
                            }
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        abs_ineq: {
            grade: 10, track: 'required', title: '絕對值不等式整數解個數',
            run: () => {
                const a = randInt(-4, 5);
                const d = randInt(2, 6);
                const count = 2 * d + 1;
                const aPart = a === 0 ? 'x' : (a > 0 ? `x - ${a}` : `x + ${Math.abs(a)}`);
                return {
                    topicLabel: '高一｜數與式',
                    prompt: `滿足不等式 $|${aPart}| \\le ${d}$ 的整數 $x$ 共有多少個？`,
                    hint: `不等式 $|${aPart}| \\le ${d}$ 等價於 $-${d} \\le ${aPart} \\le ${d}$。`,
                    solutionSteps: [
                        { title: '化簡範圍', tex: `${a - d} \\le x \\le ${a + d}`, note: '兩邊同時加上中心點坐標。' },
                        { title: '計算整數個數', tex: `(${a + d}) - (${a - d}) + 1 = ${count}`, note: '包含兩端閉區間需加 1。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(count) },
                    displayAnswerTex: `${count}`,
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (v === count - 1) return '算端點個數時「終點減起點」之後記得再加 1（因為包含端點）！';
                            if (v === count - 2) return '本題是小於等於（≤），兩端整數都算在內喔！';
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        double_radical: {
            grade: 10, track: 'required', title: '雙重根號化簡',
            run: () => {
                const primes = [2, 3, 5, 7, 11];
                const q = primes[randInt(0, 2)];
                const p = primes[randInt(3, 4)];
                const isMinus = Math.random() < 0.55;
                const sum = p + q;
                const prod = p * q;
                const sign = isMinus ? '-' : '+';
                const ansPlain = isMinus ? `sqrt(${p})-sqrt(${q})` : `sqrt(${p})+sqrt(${q})`;
                const ansTex = isMinus ? `\\sqrt{${p}} - \\sqrt{${q}}` : `\\sqrt{${p}} + \\sqrt{${q}}`;

                return {
                    topicLabel: '高一｜數與式',
                    prompt: `化簡雙重根號 $\\sqrt{${sum} ${sign} 2\\sqrt{${prod}}}$。（請以根式作答）`,
                    hint: `尋找兩正數滿足相乘為 $${prod}$ 且相加為 $${sum}$。`,
                    solutionSteps: [
                        { title: '拆解乘積與和', tex: `${sum} = ${p} + ${q},\\quad ${prod} = ${p} \\times ${q}`, note: `湊成 $(\\sqrt{${p}} ${sign} \\sqrt{${q}})^2$ 形式。` },
                        { title: '開方化簡', tex: `\\sqrt{(\\sqrt{${p}} ${sign} \\sqrt{${q}})^2} = ${ansTex}`, note: '確保開出結果大於零（大減小）。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: ansPlain, requireExact: true },
                    displayAnswerTex: ansTex,
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            const exp = Math.sqrt(p) + (isMinus ? -1 : 1) * Math.sqrt(q);
                            if (isMinus && Math.abs(v + exp) < 1e-4) {
                                return '根號開出來必須為正數！相減時要取大減小（較大數放前面）。';
                            }
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        line_eq: {
            grade: 10, track: 'required', title: '過兩點求直線方程式',
            run: () => {
                const { Frac } = getE();
                const x1 = randInt(-3, 2);
                const y1 = randInt(-4, 4);
                const dx = randNonZero(-3, 4);
                const dy = randNonZero(-4, 4);
                const x2 = x1 + dx;
                const y2 = y1 + dy;
                const m = new Frac(dy, dx);
                // 點斜式化簡為 Ax + By = C
                const A = dy;
                const B = -dx;
                const C = dy * x1 - dx * y1;
                const ansEq = `${A}*x + (${B})*y = ${C}`;

                return {
                    topicLabel: '高一｜直線與圓',
                    prompt: `求通過兩點 $A(${x1}, ${y1})$ 與 $B(${x2}, ${y2})$ 的直線方程式（如 $2x - y = 3$ 或斜截式皆可）。`,
                    hint: `先計算斜率 $m = \\frac{${y2} - (${y1})}{${x2} - (${x1})} = ${m.toTex()}$。`,
                    solutionSteps: [
                        { title: '計算斜率', tex: `m = \\frac{${y2} - (${y1})}{${x2} - (${x1})} = ${m.toTex()}`, note: '縱坐標差除以橫坐標差。' },
                        { title: '代入點斜式', tex: `y - (${y1}) = ${m.toTex()}(x - (${x1}))`, note: '可整理為一般式或斜截式，系統皆會自動判別等價。' }
                    ],
                    answerSpec: { mode: 'equation', answer: ansEq },
                    displayAnswerTex: `y - (${y1}) = ${m.toTex()}(x - (${x1}))`,
                    diagnose: () => '請檢查方程式兩側是否同時含有 x, y 與常數項並包含「=」，或確認斜率分子分母有無寫反。'
                };
            }
        },

        point_to_line: {
            grade: 10, track: 'required', title: '點到直線距離',
            run: () => {
                const { Radical } = getE();
                const triples = [[3, 4, 5], [4, -3, 5], [1, 2, null], [2, -1, null], [1, 1, null]];
                const [A, B] = pick(triples);
                const normSq = A * A + B * B;
                const x0 = randInt(-3, 3);
                const y0 = randInt(-3, 3);
                const rawVal = A * x0 + B * y0;
                const C = rawVal + pick([-1, 1]) * randInt(2, 6);
                const num = Math.abs(rawVal - C);
                const distRad = Radical.single(num, normSq, normSq);
                const lineTex = `${A === 1 ? '' : (A === -1 ? '-' : A)}x ${B >= 0 ? '+ ' + (B === 1 ? '' : B) : '- ' + (Math.abs(B) === 1 ? '' : Math.abs(B))}y ${C >= 0 ? '- ' + C : '+ ' + Math.abs(C)} = 0`;

                return {
                    topicLabel: '高一｜直線與圓',
                    prompt: `求點 $P(${x0}, ${y0})$ 到直線 $L: ${lineTex}$ 的距離。（請保留最簡分數或根式）`,
                    hint: `套用點到直線距離公式 $d = \\frac{|Ax_0 + By_0 + C_{\\text{常}}|}{\\sqrt{A^2 + B^2}}$。`,
                    solutionSteps: [
                        { title: '代入距離公式', tex: `d = \\frac{|${A}(${x0}) + (${B})(${y0}) ${C >= 0 ? '- ' + C : '+ ' + Math.abs(C)}|}{\\sqrt{${A}^2 + (${B})^2}} = \\frac{${num}}{\\sqrt{${normSq}}}`, note: '注意一般式必須移項讓右邊等於 0。' },
                        { title: '有理化化簡', tex: `d = ${distRad.toTex()}`, note: '將分母根號有理化至最簡形式。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: distRad.toPlain(), requireExact: true },
                    displayAnswerTex: distRad.toTex(),
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (Math.abs(v + distRad.toNumber()) < 1e-4) return '距離必須大於或等於零，分子別忘了取絕對值！';
                            if (Math.abs(v - num) < 1e-4) return '別忘了分母還要除以法向量長度 √(A² + B²)！';
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        circle_chord: {
            grade: 10, track: 'required', title: '圓與直線截出之弦長',
            run: () => {
                const { Radical } = getE();
                const d = randInt(1, 4);
                const r = d + randInt(1, 4);
                const halfSq = r * r - d * d;
                const chordRad = Radical.single(2, halfSq, 1);

                return {
                    topicLabel: '高一｜直線與圓',
                    prompt: `已知一圓的半徑為 $${r}$，且圓心到直線 $L$ 的垂直距離為 $${d}$，求直線 $L$ 被此圓所截出的弦長。（請以最簡根式作答）`,
                    hint: `弦心距、半弦長與半徑構成直角三角形：半弦長 $= \\sqrt{r^2 - d^2}$。`,
                    solutionSteps: [
                        { title: '求半弦長', tex: `\\text{半弦長} = \\sqrt{${r}^2 - ${d}^2} = \\sqrt{${halfSq}}`, note: '圓心到弦的垂線會平分該弦。' },
                        { title: '乘以 2 得全弦長', tex: `\\text{弦長} = 2\\sqrt{${halfSq}} = ${chordRad.toTex()}`, note: '記得將半弦長乘以 2。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: chordRad.toPlain(), requireExact: true },
                    displayAnswerTex: chordRad.toTex(),
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (Math.abs(v - Math.sqrt(halfSq)) < 1e-4) {
                                return '你算出來的是「半弦長」，題目問的是整條弦的長度，記得乘以 2 喔！';
                            }
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        poly_remainder: {
            grade: 10, track: 'required', title: '餘式定理求餘數',
            run: () => {
                const { formatPolyTex } = getE();
                const c3 = pick([1, 2, -1]);
                const c2 = randInt(-4, 4);
                const c1 = randInt(-5, 5);
                const c0 = randInt(-6, 6);
                const a = pick([-2, -1, 1, 2]);
                const ans = c3 * a * a * a + c2 * a * a + c1 * a + c0;
                const polyTex = formatPolyTex([c3, c2, c1, c0]);
                const divTex = a > 0 ? `x - ${a}` : `x + ${Math.abs(a)}`;

                return {
                    topicLabel: '高一｜多項式函數',
                    prompt: `設多項式 $f(x) = ${polyTex}$，求 $f(x)$ 除以 $(${divTex})$ 的餘式。`,
                    hint: `依餘式定理，$f(x)$ 除以 $(x - a)$ 的餘式即為 $f(a)$。`,
                    solutionSteps: [
                        { title: '套用餘式定理', tex: `\\text{餘式} = f(${a})`, note: `令除式 ${divTex} = 0 得 x = ${a}。` },
                        { title: '代入計算', tex: `f(${a}) = ${c3}(${a})^3 + (${c2})(${a})^2 + (${c1})(${a}) + (${c0}) = ${ans}`, note: '細心處理負數次方的正負號。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(ans) },
                    displayAnswerTex: `${ans}`,
                    diagnose: (raw) => {
                        const wrongSignAns = c3 * (-a) ** 3 + c2 * (-a) ** 2 + c1 * (-a) + c0;
                        try {
                            if (getE().evalNumeric(raw) === wrongSignAns && wrongSignAns !== ans) {
                                return `令除式 (${divTex}) = 0，代入的數應為 x = ${a}（注意不要代反符號成 ${-a}）。`;
                            }
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        poly_quadratic_extrema: {
            grade: 10, track: 'required', title: '二次函數在閉區間的極值',
            run: () => {
                const a = pick([1, -1, 2]);
                const h = randInt(-1, 3);
                const k = randInt(-4, 4);
                const b = -2 * a * h;
                const c = a * h * h + k;
                const p = h - randInt(1, 3);
                const q = h + randInt(1, 3);
                const f = x => a * (x - h) * (x - h) + k;
                const askMax = Math.random() < 0.5;
                const candidates = [f(p), f(q), f(h)];
                const ans = askMax ? Math.max(...candidates) : Math.min(...candidates);
                const polyTex = getE().formatPolyTex([a, b, c]);

                return {
                    topicLabel: '高一｜多項式函數',
                    prompt: `求二次函數 $f(x) = ${polyTex}$ 在區間 $${p} \\le x \\le ${q}$ 上的**${askMax ? '最大' : '最小'}值**。`,
                    hint: `先配方找出頂點 $x = ${h}$，並確認頂點是否落在區間 $[${p}, ${q}]$ 內。`,
                    solutionSteps: [
                        { title: '配方法找頂點', tex: `f(x) = ${a === 1 ? '' : (a === -1 ? '-' : a)}(x ${h >= 0 ? '- ' + h : '+ ' + Math.abs(h)})^2 ${k >= 0 ? '+ ' + k : '- ' + Math.abs(k)}`, note: `開口向${a > 0 ? '上' : '下'}，頂點為 (${h}, ${k})。` },
                        { title: '比較頂點與兩端點', tex: `f(${h}) = ${f(h)},\\; f(${p}) = ${f(p)},\\; f(${q}) = ${f(q)}`, note: `${askMax ? '最大' : '最小'}值為 ${ans}。` }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(ans) },
                    displayAnswerTex: `${ans}`,
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (v === k && ans !== k) return `開口向${a > 0 ? '上' : '下'}，頂點其實是${a > 0 ? '最小' : '最大'}值，本題問的是相反方向的端點極值喔！`;
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        cubic_center: {
            grade: 10, track: 'required', title: '三次函數的對稱中心',
            run: () => {
                const a = pick([1, 2, -1]);
                const h = randNonZero(-3, 3);
                const p = randInt(-3, 3);
                const k = randInt(-4, 4);
                const c2 = -3 * a * h;
                const c1 = 3 * a * h * h + p;
                const c0 = -a * h * h * h - p * h + k;
                const polyTex = getE().formatPolyTex([a, c2, c1, c0]);

                return {
                    topicLabel: '高一｜多項式函數',
                    prompt: `求三次函數 $f(x) = ${polyTex}$ 圖形的對稱中心坐標 $(h, k)$。（請以 h, k 格式輸入）`,
                    hint: `三次函數 $ax^3+bx^2+cx+d$ 對稱中心橫坐標為 $h = -\\frac{b}{3a}$。`,
                    solutionSteps: [
                        { title: '計算對稱中心橫坐標 h', tex: `h = -\\frac{${c2}}{3 \\times (${a})} = ${h}`, note: '可利用公式或連續綜合除法配方求得。' },
                        { title: '代入原函數求 k', tex: `k = f(${h}) = ${k}`, note: `對稱中心為 (${h}, ${k})。` }
                    ],
                    answerSpec: { mode: 'tuple', answer: [String(h), String(k)] },
                    displayAnswerTex: `(${h}, ${k})`,
                    diagnose: (raw) => {
                        if (raw.includes(String(-h))) return '檢查一下公式 h = -b/(3a) 的負號有沒有寫反！';
                        return null;
                    }
                };
            }
        },

        // =========================================================
        // 二、高一下（數學 2）：數列、排組機、數據分析、三角比
        // =========================================================
        seq_recurrence: {
            grade: 10, track: 'required', title: '線性遞迴數列求值',
            run: () => {
                const p = pick([2, 3]);
                const q = randNonZero(-3, 4);
                const a1 = randInt(1, 5);
                const seq = [a1];
                for (let i = 1; i < 4; i++) seq.push(p * seq[i - 1] + q);

                return {
                    topicLabel: '高一｜數列與級數',
                    prompt: `已知數列 $\\langle a_n \\rangle$ 滿足 $a_1 = ${a1}$，且對所有正整數 $n$ 皆有 $a_{n+1} = ${p}a_n ${q >= 0 ? '+ ' + q : '- ' + Math.abs(q)}$，求 $a_4$ 之值。`,
                    hint: `依序將 $n = 1, 2, 3$ 代入遞迴關係式計算 $a_2, a_3, a_4$。`,
                    solutionSteps: [
                        { title: '逐項遞推', tex: `a_2 = ${seq[1]},\\; a_3 = ${seq[2]},\\; a_4 = ${p}(${seq[2]}) ${q >= 0 ? '+ ' + q : '- ' + Math.abs(q)} = ${seq[3]}`, note: '少項數時直接遞推最不易出錯。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(seq[3]) },
                    displayAnswerTex: `${seq[3]}`
                };
            }
        },

        comb_adjacent: {
            grade: 10, track: 'required', title: '排列組合（相鄰綁定法）',
            run: () => {
                const total = randInt(5, 7);
                const together = pick([2, 3]);
                const fact = n => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
                const groups = total - together + 1;
                const ans = fact(groups) * fact(together);

                return {
                    topicLabel: '高一｜排列組合與機率',
                    prompt: `有 $${total}$ 名同學排成一列拍照，其中甲、乙${together === 3 ? '、丙三人' : '兩人'}必須完全相鄰，共有多少種排法？`,
                    hint: `將必須相鄰的 $${together}$ 人綁成一體，先進行「團體排列」再乘上「內部排列」。`,
                    solutionSteps: [
                        { title: '綁定計數', tex: `\\text{視為 } (${total} - ${together} + 1) = ${groups} \\text{ 個物件排列} = ${groups}!`, note: '先將綁在一起的人視為一個大單位。' },
                        { title: '乘以內部排列', tex: `${groups}! \\times ${together}! = ${fact(groups)} \\times ${fact(together)} = ${ans}`, note: '相鄰組內部也可互換位置。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(ans) },
                    displayAnswerTex: `${ans}`,
                    diagnose: (raw) => {
                        try {
                            if (getE().evalNumeric(raw) === fact(groups)) return '別忘了綁在一起的人「內部」還可以自行交換排列（× ' + together + '!）！';
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        binomial_coeff: {
            grade: 10, track: 'required', title: '二項式定理指定項係數',
            run: () => {
                const n = randInt(4, 6);
                const k = randInt(1, n - 1);
                const a = pick([1, 2]);
                const b = pick([1, -1, 2]);
                const comb = (nn, kk) => { let r = 1; for (let i = 1; i <= kk; i++) r = (r * (nn - i + 1)) / i; return r; };
                const coeff = comb(n, k) * Math.pow(a, n - k) * Math.pow(b, k);
                const targetPow = n - k;
                const bTex = b > 0 ? `+ ${b}` : `- ${Math.abs(b)}`;

                return {
                    topicLabel: '高一｜排列組合與機率',
                    prompt: `求二項式 $(${a === 1 ? '' : a}x ${bTex})^{${n}}$ 展開式中，$x^{${targetPow}}$ 項的係數。`,
                    hint: `一般項為 $C^{${n}}_k (${a === 1 ? '' : a}x)^{${n}-k} (${b})^k$。`,
                    solutionSteps: [
                        { title: '確定次數指標', tex: `${n} - k = ${targetPow} \\implies k = ${k}`, note: '找出對應目標次方的 k 值。' },
                        { title: '計算該項係數', tex: `C^{${n}}_{${k}} \\cdot (${a})^{${n - k}} \\cdot (${b})^{${k}} = ${comb(n, k)} \\times ${Math.pow(a, n - k)} \\times (${Math.pow(b, k)}) = ${coeff}`, note: '特別注意負號的偶／奇次方。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(coeff) },
                    displayAnswerTex: `${coeff}`
                };
            }
        },

        data_linear_transform: {
            grade: 10, track: 'required', title: '資料線性伸縮與平移',
            run: () => {
                const muX = randInt(45, 65);
                const sigX = randInt(4, 10);
                const a = pick([-3, -2, 2, 3]);
                const b = randNonZero(-8, 12);
                const muY = a * muX + b;
                const sigY = Math.abs(a) * sigX;

                return {
                    topicLabel: '高一｜數據分析',
                    prompt: `某班數學成績平均數 $\\mu_X = ${muX}$、標準差 $\\sigma_X = ${sigX}$。若老師依公式 $Y = ${a}X ${b >= 0 ? '+ ' + b : '- ' + Math.abs(b)}$ 調整分數，求調整後的**新平均數 $\\mu_Y$ 與新標準差 $\\sigma_Y$**（請以 $\\mu_Y, \\sigma_Y$ 順序逗號分隔輸入）。`,
                    hint: `平均數會受伸縮與平移影響（$\\mu_Y = a\\mu_X + b$），標準差只受伸縮影響且必取絕對值（$\\sigma_Y = |a|\\sigma_X$）。`,
                    solutionSteps: [
                        { title: '計算新平均數', tex: `\\mu_Y = (${a})(${muX}) ${b >= 0 ? '+ ' + b : '- ' + Math.abs(b)} = ${muY}`, note: '加減常數會改變集中趨勢位置。' },
                        { title: '計算新標準差', tex: `\\sigma_Y = |${a}| \\times ${sigX} = ${sigY}`, note: '全班同時加減 b 分不影響離散程度，且標準差恆不為負。' }
                    ],
                    answerSpec: { mode: 'tuple', answer: [String(muY), String(sigY)] },
                    displayAnswerTex: `(${muY},\\; ${sigY})`,
                    diagnose: (raw) => {
                        if (raw.includes(String(a * sigX)) && a < 0) return '標準差永遠不能為負數！別忘了乘以 |a| 的絕對值。';
                        if (raw.includes(String(Math.abs(a) * sigX + b))) return '平移常數 b 不會改變標準差的大小！';
                        return null;
                    }
                };
            }
        },

        trig_cosine_law: {
            grade: 10, track: 'required', title: '餘弦定理求邊長',
            run: () => {
                const { Radical } = getE();
                const b = randInt(3, 7);
                const c = randInt(4, 8);
                const angleChoices = [
                    { deg: 60, cosNum: 1, cosDen: 2, tex: '\\frac{1}{2}' },
                    { deg: 120, cosNum: -1, cosDen: 2, tex: '-\\frac{1}{2}' }
                ];
                const ang = pick(angleChoices);
                const aSq = b * b + c * c - (2 * b * c * ang.cosNum) / ang.cosDen;
                const aRad = Radical.single(1, aSq, 1);

                return {
                    topicLabel: '高一｜三角比',
                    prompt: `在 $\\triangle ABC$ 中，已知 $b = ${b}$、$c = ${c}$、且夾角 $\\angle A = ${ang.deg}^\\circ$，求對邊長 $a$。（請以最簡根式或整數作答）`,
                    hint: `使用餘弦定理：$a^2 = b^2 + c^2 - 2bc\\cos A$。`,
                    solutionSteps: [
                        { title: '代入餘弦定理', tex: `a^2 = ${b}^2 + ${c}^2 - 2(${b})(${c})\\cos ${ang.deg}^\\circ = ${b * b + c * c} - ${2 * b * c} \\cdot (${ang.cosNum > 0 ? '' : '-'}\\frac{1}{2}) = ${aSq}`, note: '特別注意鈍角餘弦值為負。' },
                        { title: '開方求邊長', tex: `a = \\sqrt{${aSq}} = ${aRad.toTex()}`, note: '邊長必取正值並化為最簡根式。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: aRad.toPlain(), requireExact: true },
                    displayAnswerTex: aRad.toTex(),
                    diagnose: (raw) => {
                        try {
                            if (Math.abs(getE().evalNumeric(raw) - aSq) < 1e-4) return '這是 a² 的數值，別忘了最後要開根號！';
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        // =========================================================
        // 三、高二（數A / 數B）：三角函數、指對數、向量、空間、矩陣、貝氏
        // =========================================================
        trig_sector: {
            grade: 11, track: 'math_a', title: '弧度量與扇形面積',
            run: () => {
                const { Frac } = getE();
                const r = pick([4, 6, 8, 9, 12]);
                const angleFrac = pick([[1, 3], [1, 4], [2, 3], [3, 4], [1, 6]]);
                const th = new Frac(angleFrac[0], angleFrac[1]);
                const areaCoef = new Frac(1, 2).mul(r * r).mul(th);
                const areaPlain = `${areaCoef.toPlain()}*pi`;
                const areaTex = areaCoef.isOne() ? '\\pi' : `${areaCoef.toTex()}\\pi`;

                return {
                    topicLabel: '高二｜三角函數',
                    prompt: `已知一扇形的半徑為 $${r}$，圓心角為 $${th.isOne() ? '' : th.toTex()}\\pi$ 弧度，求此扇形的面積。（答案請保留 $\\pi$，如 6pi）`,
                    hint: `弧度制扇形面積公式：$A = \\frac{1}{2} r^2 \\theta$。`,
                    solutionSteps: [
                        { title: '代入扇形面積公式', tex: `A = \\frac{1}{2} \\times ${r}^2 \\times (${th.toTex()}\\pi) = ${areaTex}`, note: '使用弧度制時不需再除以 360°。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: areaPlain, requireExact: true },
                    displayAnswerTex: areaTex
                };
            }
        },

        trig_double_angle: {
            grade: 11, track: 'math_a', title: '二倍角公式與象限判號',
            run: () => {
                const { Frac } = getE();
                const triple = pick([[3, 4, 5], [5, 12, 13]]);
                const [opp, adj, hyp] = triple;
                const isQ2 = Math.random() < 0.6;
                const sinTheta = new Frac(opp, hyp);
                const cosTheta = new Frac(isQ2 ? -adj : adj, hyp);
                const sin2 = new Frac(2).mul(sinTheta).mul(cosTheta);

                return {
                    topicLabel: '高二數A｜三角函數',
                    prompt: `已知 $\\sin\\theta = ${sinTheta.toTex()}$，且 $\\theta$ 為第${isQ2 ? '二' : '一'}象限角，求 $\\sin 2\\theta$ 之值。（請以最簡分數作答）`,
                    hint: `先由商數與平方關係配合象限求出 $\\cos\\theta$，再套用 $\\sin 2\\theta = 2\\sin\\theta\\cos\\theta$。`,
                    solutionSteps: [
                        { title: '求 cosθ', tex: `\\cos\\theta = ${cosTheta.toTex()}`, note: `第${isQ2 ? '二象限餘弦為負' : '一象限皆為正'}。` },
                        { title: '代入二倍角公式', tex: `\\sin 2\\theta = 2(${sinTheta.toTex()})(${cosTheta.toTex()}) = ${sin2.toTex()}`, note: '注意分數相乘化簡至最簡。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: sin2.toPlain(), requireExact: true },
                    displayAnswerTex: sin2.toTex(),
                    diagnose: (raw) => {
                        try {
                            if (Math.abs(getE().evalNumeric(raw) + sin2.toNumber()) < 1e-4) {
                                return '正負號反了！請重新確認題目指定的象限中 cosθ 的正負號。';
                            }
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        log_laws: {
            grade: 11, track: 'math_a', title: '對數律與換底化簡',
            run: () => {
                const base = pick([2, 3, 5]);
                const p1 = randInt(2, 4);
                const p2 = randInt(1, 3);
                const k = pick([2, 3]);
                const val1 = Math.pow(base, p1);
                const val2 = Math.pow(base, p2);
                const ans = p1 + k * p2;

                return {
                    topicLabel: '高二｜指數與對數函數',
                    prompt: `計算對數式 $\\log_{${base}} ${val1} + ${k}\\log_{${base}} ${val2}$ 之值。`,
                    hint: `利用 $\\log_a(b^r) = r\\log_a b$ 與同底對數相加等於真數相乘。`,
                    solutionSteps: [
                        { title: '分別化簡指數', tex: `\\log_{${base}} ${base}^{${p1}} + ${k}\\log_{${base}} ${base}^{${p2}} = ${p1} + ${k}(${p2}) = ${ans}`, note: '將真數化為同底的次方形式即可直接讀出指數。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(ans) },
                    displayAnswerTex: `${ans}`
                };
            }
        },

        vec2d_dot_proj: {
            grade: 11, track: 'math_a', title: '平面向量內積與正射影',
            run: () => {
                const { Frac } = getE();
                const ux = randNonZero(-4, 4);
                const uy = randNonZero(-4, 4);
                const vx = pick([3, 4, -3]);
                const vy = vx === 3 || vx === -3 ? 4 : 3;
                const dot = ux * vx + uy * vy;
                const vSq = vx * vx + vy * vy; // 25
                const scale = new Frac(dot, vSq);
                const px = scale.mul(vx);
                const py = scale.mul(vy);

                return {
                    topicLabel: '高二｜平面向量',
                    prompt: `已知平面向量 $\\vec{u} = (${ux}, ${uy})$、$\\vec{v} = (${vx}, ${vy})$，求 $\\vec{u}$ 在 $\\vec{v}$ 方向上的**正射影** $(p_x, p_y)$。（請以分數逗號分隔輸入）`,
                    hint: `正射影公式為 $\\left(\\frac{\\vec{u} \\cdot \\vec{v}}{|\\vec{v}|^2}\\right)\\vec{v}$。`,
                    solutionSteps: [
                        { title: '計算內積與長度平方', tex: `\\vec{u}\\cdot\\vec{v} = ${ux}(${vx}) + ${uy}(${vy}) = ${dot},\\quad |\\vec{v}|^2 = ${vx}^2 + ${vy}^2 = ${vSq}`, note: '分母記得是 |v| 的平方，而不是開根號。' },
                        { title: '乘以方向向量 v', tex: `\\frac{${dot}}{${vSq}}(${vx}, ${vy}) = \\left(${px.toTex()},\\; ${py.toTex()}\\right)`, note: '正射影本身是一個向量。' }
                    ],
                    answerSpec: { mode: 'tuple', answer: [px.toPlain(), py.toPlain()], requireExact: true },
                    displayAnswerTex: `\\left(${px.toTex()},\\; ${py.toTex()}\\right)`
                };
            }
        },

        vec2d_area_det: {
            grade: 11, track: 'math_a', title: '二階行列式求三角形面積',
            run: () => {
                const { Frac } = getE();
                const ux = randNonZero(-4, 5);
                const uy = randNonZero(-4, 5);
                const vx = randNonZero(-4, 5);
                const vy = randNonZero(-4, 5);
                const detVal = ux * vy - uy * vx;
                if (detVal === 0) return GENERATORS.vec2d_area_det.run();
                const area = new Frac(Math.abs(detVal), 2);

                return {
                    topicLabel: '高二數A｜平面向量',
                    prompt: `已知 $\\vec{AB} = (${ux}, ${uy})$、$\\vec{AC} = (${vx}, ${vy})$，求 $\\triangle ABC$ 的面積。（請以最簡分數或整數作答）`,
                    hint: `由兩邊向量所張成的三角形面積為 $\\frac{1}{2} |\\det(\\vec{AB}, \\vec{AC})|$。`,
                    solutionSteps: [
                        { title: '計算二階行列式', tex: `\\det\\begin{bmatrix} ${ux} & ${uy} \\\\ ${vx} & ${vy} \\end{bmatrix} = (${ux})(${vy}) - (${uy})(${vx}) = ${detVal}`, note: '交叉相乘再相減。' },
                        { title: '取絕對值並除以 2', tex: `\\text{面積} = \\frac{1}{2}|${detVal}| = ${area.toTex()}`, note: '平行四邊形面積才不需除以 2，三角形務必除以 2！' }
                    ],
                    answerSpec: { mode: 'numeric', answer: area.toPlain(), requireExact: true },
                    displayAnswerTex: area.toTex(),
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (Math.abs(v - Math.abs(detVal)) < 1e-4) return '這是平行四邊形的面積，求「三角形」面積記得還要除以 2！';
                            if (v < 0) return '面積必須為正數，行列式計算後要記得加上絕對值！';
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        vec3d_cross_vol: {
            grade: 11, track: 'math_a', title: '空間向量平行六面體體積',
            run: () => {
                const { Matrix } = getE();
                const u = [randInt(1, 3), randInt(-2, 2), randInt(0, 2)];
                const v = [randInt(-1, 2), randInt(1, 3), randInt(-1, 2)];
                const w = [randInt(-2, 2), randInt(-1, 2), randInt(1, 3)];
                const M = new Matrix([u, v, w]);
                const det = M.det();
                if (det.isZero()) return GENERATORS.vec3d_cross_vol.run();
                const vol = det.abs();

                return {
                    topicLabel: '高二數A｜空間向量',
                    prompt: `已知空間中三向量 $\\vec{u} = (${u.join(', ')})\\text{、}\\vec{v} = (${v.join(', ')})\\text{、}\\vec{w} = (${w.join(', ')})$，求此三向量所張成之平行六面體體積。`,
                    hint: `平行六面體體積等於三向量組成之三階行列式的絕對值 $|(\\vec{u} \\times \\vec{v}) \\cdot \\vec{w}|$。`,
                    solutionSteps: [
                        { title: '列出三階行列式', tex: `\\det ${M.toTex()} = ${det.toTex()}`, note: '可按第一列降階或利用對角線法展開。' },
                        { title: '取絕對值', tex: `\\text{體積} = |${det.toTex()}| = ${vol.toTex()}`, note: '體積必取非負實數。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: vol.toPlain() },
                    displayAnswerTex: vol.toTex()
                };
            }
        },

        space_point_plane_dist: {
            grade: 11, track: 'math_a', title: '空間點到平面距離',
            run: () => {
                const { Radical } = getE();
                const triples = [[1, 2, 2], [2, -1, 2], [2, 3, 6], [1, 1, 1]];
                const [a, b, c] = pick(triples);
                const normSq = a * a + b * b + c * c;
                const p = [randInt(-2, 3), randInt(-2, 3), randInt(-2, 3)];
                const raw = a * p[0] + b * p[1] + c * p[2];
                const d = raw + pick([-1, 1]) * randInt(2, 6);
                const num = Math.abs(raw - d);
                const distRad = Radical.single(num, normSq, normSq);
                const plTex = `${a === 1 ? '' : a}x ${b >= 0 ? '+ ' + (b === 1 ? '' : b) : '- ' + Math.abs(b)}y ${c >= 0 ? '+ ' + (c === 1 ? '' : c) : '- ' + Math.abs(c)}z = ${d}`;

                return {
                    topicLabel: '高二數A｜空間平面與直線',
                    prompt: `求點 $P(${p.join(', ')}) $ 到平面 $E: ${plTex}$ 的距離。（請保留最簡分數或根式）`,
                    hint: `將點坐標代入平面一般式 $ax + by + cz - d = 0$，再除以法向量長度 $\\sqrt{a^2+b^2+c^2}$。`,
                    solutionSteps: [
                        { title: '代入空間距離公式', tex: `d = \\frac{|${a}(${p[0]}) + (${b})(${p[1]}) + (${c})(${p[2]}) - (${d})|}{\\sqrt{${a}^2 + (${b})^2 + (${c})^2}} = \\frac{${num}}{\\sqrt{${normSq}}} = ${distRad.toTex()}`, note: '注意右邊常數 d 移項後的正負號。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: distRad.toPlain(), requireExact: true },
                    displayAnswerTex: distRad.toTex()
                };
            }
        },

        matrix_inv_det: {
            grade: 11, track: 'math_a', title: '二階矩陣反方陣與行列式',
            run: () => {
                const { Matrix } = getE();
                const a = randInt(1, 4);
                const d = randInt(1, 4);
                const b = randInt(0, 3);
                const c = randInt(0, 3);
                const M = new Matrix([[a, b], [c, d]]);
                const det = M.det();
                if (det.isZero()) return GENERATORS.matrix_inv_det.run();
                const inv = M.inv2x2();
                const askRow = 0, askCol = 1;
                const targetVal = inv.rows[askRow][askCol];

                return {
                    topicLabel: '高二數A｜矩陣',
                    prompt: `設二階方陣 $A = ${M.toTex()}$，求反方陣 $A^{-1}$ 中「第 1 列第 2 行」的元素。（請以最簡分數或整數作答）`,
                    hint: `二階反方陣公式：$A^{-1} = \\frac{1}{ad - bc} \\begin{bmatrix} d & -b \\\\ -c & a \\end{bmatrix}$。`,
                    solutionSteps: [
                        { title: '計算行列式', tex: `\\det(A) = ${a}\\cdot${d} - ${b}\\cdot${c} = ${det.toTex()}`, note: '行列式非零反方陣才存在。' },
                        { title: '套用反方陣公式', tex: `A^{-1} = ${inv.toTex()}`, note: `主對角線互換、副對角線變號後除以行列式，第 1 列第 2 行為 ${targetVal.toTex()}。` }
                    ],
                    answerSpec: { mode: 'numeric', answer: targetVal.toPlain(), requireExact: true },
                    displayAnswerTex: targetVal.toTex(),
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (Math.abs(v + targetVal.toNumber()) < 1e-4 && !targetVal.isZero()) {
                                return '記得二階反方陣的「副對角線（b 與 c）」要變號！';
                            }
                        } catch (e) {}
                        return null;
                    }
                };
            }
        },

        markov_steady: {
            grade: 11, track: 'math_a', title: '馬可夫鏈轉移矩陣穩定狀態',
            run: () => {
                const { Frac, Matrix } = getE();
                const p = new Frac(pick([1, 2, 3]), 5); // 離開 A 往 B
                const q = new Frac(pick([1, 2, 4]), 5); // 離開 B 往 A
                const T = new Matrix([
                    [new Frac(1).sub(p), q],
                    [p, new Frac(1).sub(q)]
                ]);
                // 穩定態 x = q / (p + q)
                const steadyA = q.div(p.add(q));

                return {
                    topicLabel: '高二數A｜矩陣',
                    prompt: `已知兩品牌市占率轉移矩陣為 $T = ${T.toTex()}$，長期達穩定狀態時，品牌 A（第一列）的最終市占率比例為何？（請以最簡分數作答）`,
                    hint: `穩定狀態滿足 $T \\begin{bmatrix} x \\\\ 1-x \\end{bmatrix} = \\begin{bmatrix} x \\\\ 1-x \\end{bmatrix}$，或直接對比離去率比例。`,
                    solutionSteps: [
                        { title: '列穩定方程', tex: `${T.rows[0][0].toTex()}x + ${T.rows[0][1].toTex()}(1-x) = x`, note: '進入 A 的比例等於離開 A 的比例。' },
                        { title: '解得穩定占比', tex: `${p.toTex()}x = ${q.toTex()}(1-x) \\implies x = ${steadyA.toTex()}`, note: `穩定態為 (${steadyA.toTex()}, ${new Frac(1).sub(steadyA).toTex()})。` }
                    ],
                    answerSpec: { mode: 'numeric', answer: steadyA.toPlain(), requireExact: true },
                    displayAnswerTex: steadyA.toTex()
                };
            }
        },

        cond_prob_bayes: {
            grade: 11, track: 'math_a', title: '貝氏定理求條件機率',
            run: () => {
                const { Frac } = getE();
                const shareA = new Frac(pick([2, 3, 4]), 10);
                const shareB = new Frac(1).sub(shareA);
                const errA = new Frac(pick([2, 4, 5]), 100);
                const errB = new Frac(pick([3, 5, 6]), 100);
                const totalErr = shareA.mul(errA).add(shareB.mul(errB));
                const postA = shareA.mul(errA).div(totalErr);

                return {
                    topicLabel: '高二｜條件機率與貝氏定理',
                    prompt: `某工廠甲、乙兩條產線分別負責生產全部產品的 $${Math.round(shareA.toNumber() * 100)}\\%$ 與 $${Math.round(shareB.toNumber() * 100)}\\%$，已知甲線不良率為 $${Math.round(errA.toNumber() * 100)}\\%$，乙線不良率為 $${Math.round(errB.toNumber() * 100)}\\%$。今隨機抽檢一件產品發現為不良品，問它來自**甲產線**的機率為何？（請以最簡分數作答）`,
                    hint: `使用貝氏定理：$P(\\text{甲} \\mid \\text{不良}) = \\frac{P(\\text{甲}\\cap\\text{不良})}{P(\\text{不良})}$。`,
                    solutionSteps: [
                        { title: '計算總不良率 P(不良)', tex: `${shareA.toTex()}\\cdot${errA.toTex()} + ${shareB.toTex()}\\cdot${errB.toTex()} = ${totalErr.toTex()}`, note: '全機率定理展開兩條路徑。' },
                        { title: '求後驗條件機率', tex: `P(\\text{甲}\\mid\\text{不良}) = \\frac{${shareA.mul(errA).toTex()}}{${totalErr.toTex()}} = ${postA.toTex()}`, note: '分母為全部不良機率，分子為甲產線貢獻的不良機率。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: postA.toPlain(), requireExact: true },
                    displayAnswerTex: postA.toTex()
                };
            }
        },

        // =========================================================
        // 四、高三選修（數甲 / 數乙）：極限、微積分、隨機變數、複數、二次曲線
        // =========================================================
        limit_rational: {
            grade: 12, track: 'math_jia', title: '0/0 型有理函數極限',
            run: () => {
                const { Frac } = getE();
                const a = randNonZero(-3, 4);
                const b = randNonZero(-4, 4);
                const k = pick([1, 2]);
                // lim_{x -> a} (x^2 - (a+b)x + ab) / (k(x - a)) = (a - b) / k
                if (a === b) return GENERATORS.limit_rational.run();
                const ans = new Frac(a - b, k);
                const numTex = getE().formatPolyTex([1, -(a + b), a * b]);
                const denTex = k === 1 ? (a > 0 ? `x - ${a}` : `x + ${Math.abs(a)}`) : `${k}x ${-k * a >= 0 ? '+ ' + (-k * a) : '- ' + Math.abs(-k * a)}`;

                return {
                    topicLabel: '高三｜極限與微積分',
                    prompt: `求極限 $\\lim_{x \\to ${a}} \\frac{${numTex}}{${denTex}}$ 之值。（請以最簡分數或整數作答）`,
                    hint: `分子與分母代入 $x = ${a}$ 皆為 $0$，先將分子因式分解並約去公因式 $(x ${a > 0 ? '- ' + a : '+ ' + Math.abs(a)})$。`,
                    solutionSteps: [
                        { title: '因式分解並約分', tex: `\\frac{(x ${a > 0 ? '- ' + a : '+ ' + Math.abs(a)})(x ${b > 0 ? '- ' + b : '+ ' + Math.abs(b)})}{${k === 1 ? '' : k}(x ${a > 0 ? '- ' + a : '+ ' + Math.abs(a)})} = \\frac{x ${b > 0 ? '- ' + b : '+ ' + Math.abs(b)}}{${k}}`, note: `因為 x 趨近但不等於 ${a}，可安全約分。` },
                        { title: '代入極限點', tex: `\\frac{${a} - (${b})}{${k}} = ${ans.toTex()}`, note: '約分後已非不定型，直接代入即可。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: ans.toPlain(), requireExact: true },
                    displayAnswerTex: ans.toTex()
                };
            }
        },

        limit_infinite_series: {
            grade: 12, track: 'math_jia', title: '無窮等比級數求和',
            run: () => {
                const { Frac } = getE();
                const a1 = randInt(2, 9);
                const r = new Frac(pick([-2, -1, 1, 2, 3]), pick([4, 5]));
                const sum = new Frac(a1).div(new Frac(1).sub(r));

                return {
                    topicLabel: '高三｜極限與微積分',
                    prompt: `已知無窮等比級數的首項為 $${a1}$，公比為 $${r.toTex()}$，求此無窮級數之和。（請以最簡分數或整數作答）`,
                    hint: `當 $|r| < 1$ 時，無窮等比級數收斂至 $\\frac{a_1}{1 - r}$。`,
                    solutionSteps: [
                        { title: '確認收斂條件並代公式', tex: `S = \\frac{${a1}}{1 - (${r.toTex()})} = ${sum.toTex()}`, note: `公比絕對值小於 1，級數收斂。` }
                    ],
                    answerSpec: { mode: 'numeric', answer: sum.toPlain(), requireExact: true },
                    displayAnswerTex: sum.toTex()
                };
            }
        },

        deriv_tangent: {
            grade: 12, track: 'math_jia', title: '導數求曲線切線方程式',
            run: () => {
                const { formatPolyTex } = getE();
                const a = pick([1, 2, -1]);
                const b = randInt(-3, 3);
                const c = randInt(-4, 4);
                const x0 = randInt(-2, 2);
                const y0 = a * x0 * x0 * x0 + b * x0 + c;
                const slope = 3 * a * x0 * x0 + b;
                const intercept = y0 - slope * x0;
                const fTex = formatPolyTex([a, 0, b, c]);
                const eqStr = `y = ${slope}*x + (${intercept})`;

                return {
                    topicLabel: '高三｜微分與切線',
                    prompt: `求曲線 $y = ${fTex}$ 在點 $(${x0}, ${y0})$ 處的切線方程式。`,
                    hint: `先計算導函數 $f'(x)$，再代入 $x = ${x0}$ 求得切線斜率。`,
                    solutionSteps: [
                        { title: '求導函數與斜率', tex: `f'(x) = ${formatPolyTex([3 * a, 0, b])} \\implies m = f'(${x0}) = ${slope}`, note: '導數即為該點切線斜率。' },
                        { title: '點斜式寫出切線', tex: `y - (${y0}) = ${slope}(x - (${x0})) \\implies y = ${formatPolyTex([slope, intercept])}`, note: '一般式或斜截式皆可。' }
                    ],
                    answerSpec: { mode: 'equation', answer: eqStr },
                    displayAnswerTex: `y = ${formatPolyTex([slope, intercept])}`
                };
            }
        },

        deriv_extrema: {
            grade: 12, track: 'math_jia', title: '三次函數的相對極值',
            run: () => {
                const { formatPolyTex } = getE();
                // 確保 r1 < r2 且同奇偶，則 a=1 時所有係數為整數！
                const r1 = randInt(-2, 1);
                const r2 = r1 + pick([2, 4]);
                const d = randInt(-3, 3);
                const c2 = -(3 * (r1 + r2)) / 2;
                const c1 = 3 * r1 * r2;
                const f = x => x * x * x + c2 * x * x + c1 * x + d;
                // a=1 > 0 => 極大值在較小根 r1，極小值在較大根 r2
                const askMax = Math.random() < 0.5;
                const ans = askMax ? f(r1) : f(r2);
                const fTex = formatPolyTex([1, c2, c1, d]);

                return {
                    topicLabel: '高三｜微分的應用',
                    prompt: `求三次函數 $f(x) = ${fTex}$ 的**相對${askMax ? '極大' : '極小'}值**。`,
                    hint: `先解 $f'(x) = 0$ 找出臨界點，並依領導係數正負判斷遞增減變化。`,
                    solutionSteps: [
                        { title: '求一階導數並因式分解', tex: `f'(x) = 3x^2 ${2 * c2 >= 0 ? '+ ' + 2 * c2 : '- ' + Math.abs(2 * c2)}x ${c1 >= 0 ? '+ ' + c1 : '- ' + Math.abs(c1)} = 3(x - (${r1}))(x - (${r2})) = 0`, note: `臨界點為 x = ${r1} 與 x = ${r2}。` },
                        { title: '判斷極值點並代入', tex: `\\text{因 } a > 0\\text{，極大在 } x=${r1}\\text{、極小在 } x=${r2} \\implies f(${askMax ? r1 : r2}) = ${ans}`, note: `極${askMax ? '大' : '小'}值為 ${ans}。` }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(ans) },
                    displayAnswerTex: `${ans}`
                };
            }
        },

        integral_area: {
            grade: 12, track: 'math_jia', title: '定積分與曲線下面積',
            run: () => {
                const { Frac, formatPolyTex } = getE();
                const c2 = pick([1, 2, 3]);
                const c1 = randInt(-2, 3);
                const c0 = randInt(1, 5);
                const a = 0;
                const b = pick([1, 2, 3]);
                const F = (x) => new Frac(c2, 3).mul(x ** 3).add(new Frac(c1, 2).mul(x ** 2)).add(new Frac(c0).mul(x));
                const ans = F(b).sub(F(a));
                const fTex = formatPolyTex([c2, c1, c0]);

                return {
                    topicLabel: '高三｜積分與面積',
                    prompt: `計算定積分 $\\int_{${a}}^{${b}} (${fTex})\\,dx$ 之值。（請以最簡分數或整數作答）`,
                    hint: `套用微積分基本定理：先求反導函數 $F(x)$，再計算 $F(${b}) - F(${a})$。`,
                    solutionSteps: [
                        { title: '求反導函數', tex: `F(x) = ${new Frac(c2, 3).toTex()}x^3 ${c1 !== 0 ? new Frac(c1, 2).toTermTex('x^2', false) : ''} + ${c0}x`, note: '冪次加一並除以新冪次。' },
                        { title: '代入上下限', tex: `F(${b}) - F(${a}) = ${ans.toTex()}`, note: '細心計算分數加減。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: ans.toPlain(), requireExact: true },
                    displayAnswerTex: ans.toTex()
                };
            }
        },

        binomial_dist_ev: {
            grade: 12, track: 'math_jia', title: '二項分布期望值與變異數',
            run: () => {
                const { Frac } = getE();
                const n = pick([12, 16, 20, 25, 36]);
                const p = new Frac(pick([1, 2, 3]), 4);
                const q = new Frac(1).sub(p);
                const askVar = Math.random() < 0.5;
                const ans = askVar ? new Frac(n).mul(p).mul(q) : new Frac(n).mul(p);

                return {
                    topicLabel: '高三｜隨機變數與分布',
                    prompt: `設隨機變數 $X \\sim B(${n}, ${p.toTex()})$ 服從二項分布，求 $X$ 的**${askVar ? '變異數 $\\text{Var}(X)$' : '期望值 $E(X)$'}**。（請以最簡分數或整數作答）`,
                    hint: `二項分布 $B(n, p)$ 的期望值為 $np$，變異數為 $np(1-p)$。`,
                    solutionSteps: [
                        { title: '套用二項分布公式', tex: askVar ? `\\text{Var}(X) = ${n} \\cdot ${p.toTex()} \\cdot ${q.toTex()} = ${ans.toTex()}` : `E(X) = ${n} \\cdot ${p.toTex()} = ${ans.toTex()}`, note: '每次伯努利試驗獨立同分布。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: ans.toPlain(), requireExact: true },
                    displayAnswerTex: ans.toTex()
                };
            }
        },

        complex_polar_demoivre: {
            grade: 12, track: 'math_jia', title: '複數極式與棣美弗定理',
            run: () => {
                const r = pick([1, 2]);
                const n = pick([4, 6, 8]);
                const thetaDeg = pick([30, 45, 60]);
                const totalDeg = (n * thetaDeg) % 360;
                const mag = Math.pow(r, n);
                const reVal = Math.round(mag * Math.cos((totalDeg * Math.PI) / 180) * 1e6) / 1e6;

                // 確保實部漂亮 (cos 為 0, ±1, ±1/2)
                const cleanCos = { 0: '1', 60: '1/2', 90: '0', 120: '-1/2', 180: '-1', 240: '-1/2', 270: '0', 300: '1/2' };
                if (!cleanCos[totalDeg]) return GENERATORS.complex_polar_demoivre.run();
                const ansFrac = new (getE().Frac)(mag).mul(cleanCos[totalDeg]);

                return {
                    topicLabel: '高三｜複數平面',
                    prompt: `設複數 $z = ${r === 1 ? '' : r}(\\cos ${thetaDeg}^\\circ + i\\sin ${thetaDeg}^\\circ)$，利用棣美弗定理求 $z^{${n}}$ 的**實部**。`,
                    hint: `棣美弗定理：$[r(\\cos\\theta + i\\sin\\theta)]^n = r^n(\\cos n\\theta + i\\sin n\\theta)$。`,
                    solutionSteps: [
                        { title: '套用棣美弗定理', tex: `z^{${n}} = ${r}^{${n}}(\\cos ${n * thetaDeg}^\\circ + i\\sin ${n * thetaDeg}^\\circ)`, note: `輻角乘以 ${n} 倍為 ${n * thetaDeg}°（同界角 ${totalDeg}°）。` },
                        { title: '取出實部', tex: `\\text{Re}(z^{${n}}) = ${mag} \\cdot \\cos ${totalDeg}^\\circ = ${ansFrac.toTex()}`, note: '實部即為向徑乘以餘弦值。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: ansFrac.toPlain(), requireExact: true },
                    displayAnswerTex: ansFrac.toTex()
                };
            }
        },

        conic_ellipse_focus: {
            grade: 12, track: 'math_jia', title: '橢圓標準式與焦點距離',
            run: () => {
                const triple = pick([[3, 4, 5], [5, 12, 13]]);
                const [c, b, a] = triple;
                const askFocalDist = Math.random() < 0.5;
                const ans = askFocalDist ? 2 * c : 2 * a;

                return {
                    topicLabel: '高三數甲｜二次曲線',
                    prompt: `已知橢圓方程式 $\\frac{x^2}{${a * a}} + \\frac{y^2}{${b * b}} = 1$，求此橢圓的**${askFocalDist ? '兩焦點距離 (2c)' : '長軸長 (2a)'}**。`,
                    hint: `橢圓標準式中 $a^2 = b^2 + c^2$，長軸為較大分母開根號的兩倍。`,
                    solutionSteps: [
                        { title: '讀取 a 與 b', tex: `a = \\sqrt{${a * a}} = ${a},\\quad b = \\sqrt{${b * b}} = ${b}`, note: '橢圓以較大分母對應之軸為長軸。' },
                        { title: '求焦距 c 與目標值', tex: `c = \\sqrt{${a}^2 - ${b}^2} = ${c} \\implies ${askFocalDist ? '2c = ' + (2 * c) : '2a = ' + (2 * a)}`, note: '注意題目問的是半長度還是全距（2c / 2a）。' }
                    ],
                    answerSpec: { mode: 'numeric', answer: String(ans) },
                    displayAnswerTex: `${ans}`,
                    diagnose: (raw) => {
                        try {
                            const v = getE().evalNumeric(raw);
                            if (askFocalDist && v === c) return '題目問的是「兩焦點之間的距離 (2c)」，記得乘以 2 喔！';
                            if (!askFocalDist && v === a) return '題目問的是「長軸長 (2a)」，不是半長軸 a 喔！';
                        } catch (e) {}
                        return null;
                    }
                };
            }
        }
    };

    function generate(generatorId) {
        const gen = GENERATORS[generatorId];
        if (!gen) return null;
        const q = gen.run();
        q.id = generatorId;
        return q;
    }

    function evaluate(questionObj, userRaw) {
        const E = getE();
        const res = E.checkAnswer(userRaw, questionObj.answerSpec);
        if (!res.correct && !res.partialHint && typeof questionObj.diagnose === 'function') {
            const diag = questionObj.diagnose(userRaw);
            if (diag) res.partialHint = diag;
        }
        return res;
    }

    function listAll() {
        return Object.entries(GENERATORS).map(([id, g]) => ({
            id,
            grade: g.grade,
            track: g.track,
            title: g.title
        }));
    }

    window.MathProblems = {
        generate,
        evaluate,
        listAll
    };
})();