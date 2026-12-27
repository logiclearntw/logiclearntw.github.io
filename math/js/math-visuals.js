/**
 * 樂知學 高中數學（108 課綱）- 通用互動視覺與模擬引擎 (math/js/math-visuals.js)
 * 支援：graph2d (2D幾何/函數/向量/微積分/統計/矩陣)、space3d (Three.js 3D空間與圓錐截痕)、probsim (機率模擬)
 */

(function () {
    if (window.MathVisuals) return;

    const THREE_JS_URL = 'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js';
    const ORBIT_JS_URL = 'https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/controls/OrbitControls.js';
    let threeLoadPromise = null;

    const compiledExprCache = new Map();

    function evalExpr(exprOrNum, env) {
        if (typeof exprOrNum === 'number') return exprOrNum;
        if (exprOrNum === null || exprOrNum === undefined || exprOrNum === '') return 0;
        const key = String(exprOrNum).trim();
        const asNum = Number(key);
        if (key !== '' && Number.isFinite(asNum)) return asNum;

        let fn = compiledExprCache.get(key);
        if (!fn) {
            if (!window.MathEngine || !window.MathEngine.compileMathExpr) return NaN;
            fn = window.MathEngine.compileMathExpr(key);
            compiledExprCache.set(key, fn);
        }
        try {
            return fn(env || {});
        } catch (e) {
            return NaN;
        }
    }

    function injectVisualStyles() {
        if (document.getElementById('math-visuals-styles')) return;
        const style = document.createElement('style');
        style.id = 'math-visuals-styles';
        style.textContent = `
            .mv-root {
                display: flex;
                flex-direction: column;
                gap: 12px;
                width: 100%;
            }
            .mv-canvas-shell {
                position: relative;
                width: 100%;
                height: 360px;
                border-radius: 14px;
                border: 1px solid #e3e8ed;
                background: #ffffff;
                overflow: hidden;
            }
            .mv-canvas-shell.dark-3d {
                background: radial-gradient(circle at center, #131c31 0%, #070b15 100%);
                border-color: #1e293b;
            }
            .mv-canvas-shell canvas {
                display: block;
                width: 100%;
                height: 100%;
                touch-action: none;
            }
            .mv-overlay-tools {
                position: absolute;
                top: 10px;
                right: 10px;
                display: flex;
                gap: 6px;
                z-index: 6;
            }
            .mv-mini-btn {
                display: inline-flex;
                align-items: center;
                gap: 4px;
                padding: 5px 10px;
                border-radius: 8px;
                border: 1px solid #e3e8ed;
                background: rgba(255, 255, 255, 0.92);
                backdrop-filter: blur(6px);
                color: #263238;
                font-size: 11.5px;
                font-weight: 750;
                cursor: pointer;
                transition: all 150ms ease;
            }
            .mv-mini-btn:hover {
                border-color: #0b76d1;
                color: #0b76d1;
                background: #eaf5ff;
            }
            .mv-mini-btn svg {
                width: 14px !important;
                height: 14px !important;
                stroke: currentColor;
                fill: none;
                stroke-width: 2.2px;
                flex-shrink: 0;
            }
            .mv-sliders-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
                gap: 10px;
            }
            .mv-slider-box {
                background: #f8fafc;
                border: 1px solid #e3e8ed;
                border-radius: 10px;
                padding: 9px 12px;
                display: flex;
                flex-direction: column;
                gap: 5px;
            }
            .mv-slider-top {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 12.5px;
                font-weight: 750;
                color: #60717d;
            }
            .mv-slider-val {
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                font-size: 12px;
                font-weight: 850;
                color: #0b76d1;
                background: #eaf5ff;
                padding: 1px 7px;
                border-radius: 6px;
            }
            .mv-slider-box input[type="range"] {
                width: 100%;
                accent-color: #0b76d1;
                cursor: pointer;
                margin: 0;
            }
            .mv-readouts-grid {
                display: grid;
                grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
                gap: 8px;
            }
            .mv-readout-pill {
                background: linear-gradient(145deg, #ffffff 0%, #f0f7ff 100%);
                border: 1px solid #dce7f0;
                border-radius: 10px;
                padding: 9px 12px;
                display: flex;
                flex-direction: column;
                gap: 2px;
            }
            .mv-readout-label {
                font-size: 11px;
                font-weight: 750;
                color: #8a969e;
            }
            .mv-readout-val {
                font-size: 14.5px;
                font-weight: 850;
                color: #075da8;
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            }
            /* 機率模擬器樣式 */
            .mv-prob-card {
                background: #ffffff;
                border: 1px solid #e3e8ed;
                border-radius: 14px;
                padding: 16px;
                display: flex;
                flex-direction: column;
                gap: 14px;
            }
            .mv-prob-actions {
                display: flex;
                align-items: center;
                justify-content: space-between;
                gap: 10px;
                flex-wrap: wrap;
            }
            .mv-btn-sim {
                display: inline-flex;
                align-items: center;
                gap: 6px;
                padding: 8px 16px;
                border-radius: 9px;
                border: none;
                background: #0b76d1;
                color: #fff;
                font-size: 13px;
                font-weight: 800;
                cursor: pointer;
                transition: all 150ms ease;
            }
            .mv-btn-sim:hover { background: #075da8; transform: translateY(-1px); }
            .mv-pascal-wrap {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 5px;
                overflow-x: auto;
                padding: 6px 0;
            }
            .mv-pascal-row {
                display: flex;
                gap: 5px;
                align-items: center;
            }
            .mv-pascal-cell {
                min-width: 34px;
                height: 30px;
                padding: 0 6px;
                border-radius: 7px;
                border: 1px solid #e3e8ed;
                background: #f8fafc;
                color: #263238;
                font-size: 12px;
                font-weight: 800;
                font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                cursor: pointer;
                transition: all 140ms ease;
            }
            .mv-pascal-cell.active {
                background: #0b76d1;
                border-color: #0b76d1;
                color: #fff;
            }
            .mv-pascal-cell.parent-hit {
                background: #eaf5ff;
                border-color: #0b76d1;
                color: #075da8;
            }
            .mv-bayes-table {
                width: 100%;
                border-collapse: collapse;
                font-size: 13px;
                border: 1px solid #e3e8ed;
                border-radius: 10px;
                overflow: hidden;
            }
            .mv-bayes-table th, .mv-bayes-table td {
                padding: 9px 12px;
                border-bottom: 1px solid #f1f5f9;
                border-right: 1px solid #f1f5f9;
                text-align: center;
            }
            .mv-bayes-table th {
                background: #f8fafc;
                font-weight: 800;
                color: #60717d;
            }
            @media (max-width: 650px) {
                .mv-canvas-shell { height: 290px; }
            }
        `;
        document.head.appendChild(style);
    }

    // =========================================================
    // 1. 通用 2D 互動坐標與幾何引擎 (graph2d)
    // =========================================================
    function mountGraph2D(container, cfg) {
        const root = document.createElement('div');
        root.className = 'mv-root';

        const shell = document.createElement('div');
        shell.className = 'mv-canvas-shell';

        const canvas = document.createElement('canvas');
        shell.appendChild(canvas);

        const overlayTools = document.createElement('div');
        overlayTools.className = 'mv-overlay-tools';
        overlayTools.innerHTML = `
            <button type="button" class="mv-mini-btn" data-act="reset">
                <svg viewBox="0 0 24 24"><polyline points="1 4 1 10 7 10"></polyline><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path></svg>
                <span>重設視角</span>
            </button>
        `;
        shell.appendChild(overlayTools);
        root.appendChild(shell);

        const params = {};
        (cfg.sliders || []).forEach(s => { params[s.id] = Number(s.value); });

        const pointsState = {};
        (cfg.points || []).forEach(p => {
            pointsState[p.id] = { x: Number(p.x), y: Number(p.y) };
        });

        let scatterPts = Array.isArray(cfg.scatterPts) ? cfg.scatterPts.map(pt => [Number(pt[0]), Number(pt[1])]) : [];
        let stepState = {};

        const initXRange = cfg.xRange || [-6, 6];
        const initYRange = cfg.yRange || [-5, 5];
        const view = {
            cx: (initXRange[0] + initXRange[1]) / 2,
            cy: (initYRange[0] + initYRange[1]) / 2,
            spanX: initXRange[1] - initXRange[0],
            spanY: initYRange[1] - initYRange[0]
        };

        // 滑桿控制區
        if (cfg.sliders && cfg.sliders.length > 0) {
            const slidersGrid = document.createElement('div');
            slidersGrid.className = 'mv-sliders-grid';
            cfg.sliders.forEach(s => {
                const box = document.createElement('div');
                box.className = 'mv-slider-box';
                const unitStr = s.unit ? ` ${s.unit}` : '';
                box.innerHTML = `
                    <div class="mv-slider-top">
                        <span>${s.label}</span>
                        <span class="mv-slider-val" id="mv-sv-${s.id}">${params[s.id]}${unitStr}</span>
                    </div>
                    <input type="range" min="${s.min}" max="${s.max}" step="${s.step || 0.1}" value="${params[s.id]}">
                `;
                const inp = box.querySelector('input');
                const valBadge = box.querySelector('.mv-slider-val');
                inp.addEventListener('input', () => {
                    params[s.id] = parseFloat(inp.value);
                    valBadge.textContent = `${params[s.id]}${unitStr}`;
                    draw();
                });
                slidersGrid.appendChild(box);
            });
            root.appendChild(slidersGrid);
        }

        // 即時數值讀數列
        let readoutsGrid = null;
        if (cfg.readouts && cfg.readouts.length > 0) {
            readoutsGrid = document.createElement('div');
            readoutsGrid.className = 'mv-readouts-grid';
            root.appendChild(readoutsGrid);
        }

        container.innerHTML = '';
        container.appendChild(root);

        function buildEnv(extra = {}) {
            const env = { ...params, ...stepState, ...extra };
            Object.entries(pointsState).forEach(([pid, pt]) => {
                env[`${pid}x`] = pt.x;
                env[`${pid}y`] = pt.y;
            });

            // 若有散佈圖點，自動計算統計特徵值 (meanX, meanY, corrR, regSlope, regIntercept)
            if (scatterPts.length >= 2) {
                const n = scatterPts.length;
                let sx = 0, sy = 0;
                scatterPts.forEach(([x, y]) => { sx += x; sy += y; });
                const mx = sx / n, my = sy / n;
                let sxx = 0, syy = 0, sxy = 0;
                scatterPts.forEach(([x, y]) => {
                    sxx += (x - mx) * (x - mx);
                    syy += (y - my) * (y - my);
                    sxy += (x - mx) * (y - my);
                });
                const r = (sxx > 0 && syy > 0) ? (sxy / Math.sqrt(sxx * syy)) : 0;
                const slope = sxx > 0 ? (sxy / sxx) : 0;
                const intercept = my - slope * mx;
                env.meanX = mx;
                env.meanY = my;
                env.corrR = r;
                env.regSlope = slope;
                env.regIntercept = intercept;
            }
            return env;
        }

        function getMapping(w, h) {
            let sx = w / view.spanX;
            let sy = h / view.spanY;
            if (cfg.aspectEqual !== false) {
                const uni = Math.min(sx, sy);
                sx = uni;
                sy = uni;
            }
            const toPx = (mx, my) => [w / 2 + (mx - view.cx) * sx, h / 2 - (my - view.cy) * sy];
            const toMath = (px, py) => [view.cx + (px - w / 2) / sx, view.cy - (py - h / 2) / sy];
            return { sx, sy, toPx, toMath };
        }

        function drawArrow(ctx, x1, y1, x2, y2, color, width = 2.4) {
            const ang = Math.atan2(y2 - y1, x2 - x1);
            const len = Math.hypot(x2 - x1, y2 - y1);
            if (len < 2) return;
            ctx.save();
            ctx.strokeStyle = color;
            ctx.fillStyle = color;
            ctx.lineWidth = width;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(x2, y2);
            ctx.lineTo(x2 - 9 * Math.cos(ang - 0.42), y2 - 9 * Math.sin(ang - 0.42));
            ctx.lineTo(x2 - 9 * Math.cos(ang + 0.42), y2 - 9 * Math.sin(ang + 0.42));
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        function draw() {
            const dpr = window.devicePixelRatio || 1;
            const w = canvas.clientWidth || 560;
            const h = canvas.clientHeight || 360;
            if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
                canvas.width = Math.round(w * dpr);
                canvas.height = Math.round(h * dpr);
            }
            const ctx = canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            const env = buildEnv();
            const map = getMapping(w, h);
            const [xMin, yMax] = map.toMath(0, 0);
            const [xMax, yMin] = map.toMath(w, h);

            // 若為單純一維數線模式 (numberLineOnly)
            if (cfg.numberLineOnly) {
                drawNumberLineScene(ctx, w, h, env, map);
                updateReadouts(env);
                return;
            }

            // 1. 格線與坐標軸
            const gridStep = pickNiceStep(xMax - xMin);
            ctx.lineWidth = 1;
            ctx.strokeStyle = '#eef2f6';
            ctx.fillStyle = '#94a3b8';
            ctx.font = '600 10.5px ui-monospace, monospace';

            const startX = Math.floor(xMin / gridStep) * gridStep;
            for (let gx = startX; gx <= xMax; gx += gridStep) {
                const [px] = map.toPx(gx, 0);
                ctx.beginPath(); ctx.moveTo(px, 0); ctx.lineTo(px, h); ctx.stroke();
                if (Math.abs(gx) > 1e-6) {
                    const [, py0] = map.toPx(0, 0);
                    const labelY = Math.max(14, Math.min(h - 6, py0 + 14));
                    ctx.fillText(Number(gx.toFixed(2)), px - 8, labelY);
                }
            }

            const startY = Math.floor(yMin / gridStep) * gridStep;
            for (let gy = startY; gy <= yMax; gy += gridStep) {
                const [, py] = map.toPx(0, gy);
                ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(w, py); ctx.stroke();
                if (Math.abs(gy) > 1e-6) {
                    const [px0] = map.toPx(0, 0);
                    const labelX = Math.max(6, Math.min(w - 28, px0 + 6));
                    ctx.fillText(Number(gy.toFixed(2)), labelX, py + 3);
                }
            }

            // 主軸線
            const [ax0, ay0] = map.toPx(0, 0);
            ctx.strokeStyle = '#94a3b8';
            ctx.lineWidth = 1.6;
            if (ay0 >= 0 && ay0 <= h) {
                ctx.beginPath(); ctx.moveTo(0, ay0); ctx.lineTo(w, ay0); ctx.stroke();
            }
            if (ax0 >= 0 && ax0 <= w) {
                ctx.beginPath(); ctx.moveTo(ax0, 0); ctx.lineTo(ax0, h); ctx.stroke();
            }

            // 2. 渲染宣告式物件
            (cfg.objects || []).forEach(obj => {
                if (obj.showStep !== undefined && stepState.activeStep !== undefined && stepState.activeStep < obj.showStep) {
                    return;
                }
                const color = obj.color || '#0b76d1';
                const lw = obj.width || 2.4;

                if (obj.type === 'matrixGrid') {
                    const m00 = evalExpr(obj.m00, env);
                    const m01 = evalExpr(obj.m01, env);
                    const m10 = evalExpr(obj.m10, env);
                    const m11 = evalExpr(obj.m11, env);

                    // 繪製變換後格線
                    ctx.save();
                    ctx.strokeStyle = 'rgba(11, 118, 209, 0.22)';
                    ctx.lineWidth = 1.2;
                    for (let k = -6; k <= 6; k++) {
                        const [ax, ay] = map.toPx(m00 * k + m01 * (-6), m10 * k + m11 * (-6));
                        const [bx, by] = map.toPx(m00 * k + m01 * 6, m10 * k + m11 * 6);
                        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();

                        const [cx, cy] = map.toPx(m00 * (-6) + m01 * k, m10 * (-6) + m11 * k);
                        const [dx, dy] = map.toPx(m00 * 6 + m01 * k, m10 * 6 + m11 * k);
                        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(dx, dy); ctx.stroke();
                    }

                    // 單位正方形變換後平行四邊形
                    const p0 = map.toPx(0, 0);
                    const p1 = map.toPx(m00, m10);
                    const p2 = map.toPx(m00 + m01, m10 + m11);
                    const p3 = map.toPx(m01, m11);
                    ctx.fillStyle = 'rgba(79, 155, 114, 0.24)';
                    ctx.strokeStyle = '#357a55';
                    ctx.lineWidth = 2;
                    ctx.beginPath();
                    ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
                    ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]);
                    ctx.closePath();
                    ctx.fill(); ctx.stroke();

                    drawArrow(ctx, p0[0], p0[1], p1[0], p1[1], '#0b76d1', 2.8);
                    drawArrow(ctx, p0[0], p0[1], p3[0], p3[1], '#d16a5d', 2.8);
                    ctx.restore();
                } else if (obj.type === 'polygon') {
                    ctx.save();
                    ctx.fillStyle = obj.fill || 'rgba(11, 118, 209, 0.14)';
                    ctx.strokeStyle = obj.stroke || color;
                    ctx.lineWidth = lw;
                    ctx.beginPath();
                    (obj.pts || []).forEach((pt, idx) => {
                        const [px, py] = map.toPx(evalExpr(pt[0], env), evalExpr(pt[1], env));
                        if (idx === 0) ctx.moveTo(px, py);
                        else ctx.lineTo(px, py);
                    });
                    ctx.closePath();
                    ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                } else if (obj.type === 'riemann') {
                    const a = evalExpr(obj.a, env);
                    const b = evalExpr(obj.b, env);
                    const n = Math.max(1, Math.min(200, Math.round(evalExpr(obj.n, env))));
                    const dx = (b - a) / n;
                    ctx.save();
                    ctx.fillStyle = obj.fill || 'rgba(11, 118, 209, 0.22)';
                    ctx.strokeStyle = obj.stroke || '#0b76d1';
                    ctx.lineWidth = n > 60 ? 0.5 : 1.2;
                    for (let i = 0; i < n; i++) {
                        const xLeft = a + i * dx;
                        const xSample = obj.mode === 'right' ? (xLeft + dx) : (obj.mode === 'mid' ? xLeft + dx / 2 : xLeft);
                        const yVal = evalExpr(obj.fn, { ...env, x: xSample });
                        if (!Number.isFinite(yVal)) continue;
                        const [px1, py0] = map.toPx(xLeft, 0);
                        const [px2, pyVal] = map.toPx(xLeft + dx, yVal);
                        ctx.fillRect(px1, Math.min(py0, pyVal), px2 - px1, Math.abs(pyVal - py0));
                        ctx.strokeRect(px1, Math.min(py0, pyVal), px2 - px1, Math.abs(pyVal - py0));
                    }
                    ctx.restore();
                } else if (obj.type === 'func') {
                    const dMin = obj.domain ? evalExpr(obj.domain[0], env) : xMin;
                    const dMax = obj.domain ? evalExpr(obj.domain[1], env) : xMax;
                    const samples = 260;
                    ctx.save();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = lw;
                    if (obj.dash) ctx.setLineDash([6, 4]);
                    ctx.beginPath();
                    let penDown = false;
                    let prevPy = null;
                    for (let i = 0; i <= samples; i++) {
                        const xv = dMin + ((dMax - dMin) * i) / samples;
                        const yv = evalExpr(obj.fn, { ...env, x: xv });
                        if (!Number.isFinite(yv)) { penDown = false; prevPy = null; continue; }
                        const [px, py] = map.toPx(xv, yv);
                        if (prevPy !== null && Math.abs(py - prevPy) > h * 0.85) {
                            penDown = false;
                        }
                        if (!penDown) { ctx.moveTo(px, py); penDown = true; }
                        else ctx.lineTo(px, py);
                        prevPy = py;
                    }
                    ctx.stroke();
                    ctx.restore();
                } else if (obj.type === 'parametric') {
                    const t0 = evalExpr(obj.tMin, env);
                    const t1 = evalExpr(obj.tMax, env);
                    const steps = 220;
                    ctx.save();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = lw;
                    ctx.beginPath();
                    let pen = false;
                    for (let i = 0; i <= steps; i++) {
                        const tv = t0 + ((t1 - t0) * i) / steps;
                        const xv = evalExpr(obj.xFn, { ...env, t: tv });
                        const yv = evalExpr(obj.yFn, { ...env, t: tv });
                        if (!Number.isFinite(xv) || !Number.isFinite(yv)) { pen = false; continue; }
                        const [px, py] = map.toPx(xv, yv);
                        if (!pen) { ctx.moveTo(px, py); pen = true; }
                        else ctx.lineTo(px, py);
                    }
                    ctx.stroke();
                    ctx.restore();
                } else if (obj.type === 'circle') {
                    const cx = evalExpr(obj.cx, env);
                    const cy = evalExpr(obj.cy, env);
                    const r = Math.max(0, evalExpr(obj.r, env));
                    const [px, py] = map.toPx(cx, cy);
                    ctx.save();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = lw;
                    if (obj.fill) ctx.fillStyle = obj.fill;
                    ctx.beginPath();
                    ctx.arc(px, py, r * map.sx, 0, Math.PI * 2);
                    if (obj.fill) ctx.fill();
                    ctx.stroke();
                    ctx.restore();
                } else if (obj.type === 'implicitLine') {
                    const A = evalExpr(obj.a, env);
                    const B = evalExpr(obj.b, env);
                    const C = evalExpr(obj.c, env);
                    ctx.save();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = lw;
                    ctx.beginPath();
                    if (Math.abs(B) > 1e-8) {
                        const yL = (C - A * xMin) / B;
                        const yR = (C - A * xMax) / B;
                        const pL = map.toPx(xMin, yL);
                        const pR = map.toPx(xMax, yR);
                        ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pR[0], pR[1]);
                    } else if (Math.abs(A) > 1e-8) {
                        const x0 = C / A;
                        const pB = map.toPx(x0, yMin);
                        const pT = map.toPx(x0, yMax);
                        ctx.moveTo(pB[0], pB[1]); ctx.lineTo(pT[0], pT[1]);
                    }
                    ctx.stroke();
                    ctx.restore();
                } else if (obj.type === 'segment') {
                    const p1 = map.toPx(evalExpr(obj.x1, env), evalExpr(obj.y1, env));
                    const p2 = map.toPx(evalExpr(obj.x2, env), evalExpr(obj.y2, env));
                    ctx.save();
                    ctx.strokeStyle = color;
                    ctx.lineWidth = lw;
                    if (obj.dash) ctx.setLineDash([5, 4]);
                    ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.stroke();
                    ctx.restore();
                } else if (obj.type === 'vector') {
                    const p1 = map.toPx(evalExpr(obj.x1 ?? 0, env), evalExpr(obj.y1 ?? 0, env));
                    const p2 = map.toPx(evalExpr(obj.x2, env), evalExpr(obj.y2, env));
                    drawArrow(ctx, p1[0], p1[1], p2[0], p2[1], color, lw);
                    if (obj.label) {
                        ctx.fillStyle = color;
                        ctx.font = '800 12.5px sans-serif';
                        ctx.fillText(obj.label, (p1[0] + p2[0]) / 2 + 8, (p1[1] + p2[1]) / 2 - 6);
                    }
                } else if (obj.type === 'tangent') {
                    const x0 = evalExpr(obj.x0, env);
                    const y0 = evalExpr(obj.fn, { ...env, x: x0 });
                    const eps = 1e-4;
                    const dy = (evalExpr(obj.fn, { ...env, x: x0 + eps }) - evalExpr(obj.fn, { ...env, x: x0 - eps })) / (2 * eps);
                    if (Number.isFinite(y0) && Number.isFinite(dy)) {
                        const yL = y0 + dy * (xMin - x0);
                        const yR = y0 + dy * (xMax - x0);
                        const pL = map.toPx(xMin, yL);
                        const pR = map.toPx(xMax, yR);
                        ctx.save();
                        ctx.strokeStyle = color;
                        ctx.lineWidth = lw;
                        ctx.beginPath(); ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pR[0], pR[1]); ctx.stroke();

                        if (obj.h !== undefined) {
                            const hVal = evalExpr(obj.h, env);
                            if (Math.abs(hVal) > 1e-3) {
                                const x1 = x0 + hVal;
                                const y1 = evalExpr(obj.fn, { ...env, x: x1 });
                                const secSlope = (y1 - y0) / hVal;
                                const sL = map.toPx(xMin, y0 + secSlope * (xMin - x0));
                                const sR = map.toPx(xMax, y0 + secSlope * (xMax - x0));
                                ctx.setLineDash([5, 4]);
                                ctx.strokeStyle = '#e49b32';
                                ctx.beginPath(); ctx.moveTo(sL[0], sL[1]); ctx.lineTo(sR[0], sR[1]); ctx.stroke();
                                const qPt = map.toPx(x1, y1);
                                ctx.fillStyle = '#e49b32';
                                ctx.beginPath(); ctx.arc(qPt[0], qPt[1], 5, 0, Math.PI * 2); ctx.fill();
                            }
                        }

                        const tPt = map.toPx(x0, y0);
                        ctx.fillStyle = color;
                        ctx.beginPath(); ctx.arc(tPt[0], tPt[1], 5.5, 0, Math.PI * 2); ctx.fill();
                        ctx.restore();
                    }
                } else if (obj.type === 'regressionLine') {
                    if (scatterPts.length >= 2) {
                        const pL = map.toPx(xMin, env.regSlope * xMin + env.regIntercept);
                        const pR = map.toPx(xMax, env.regSlope * xMax + env.regIntercept);
                        ctx.save();
                        ctx.strokeStyle = color || '#d16a5d';
                        ctx.lineWidth = 2.4;
                        ctx.beginPath(); ctx.moveTo(pL[0], pL[1]); ctx.lineTo(pR[0], pR[1]); ctx.stroke();
                        ctx.restore();
                    }
                } else if (obj.type === 'text') {
                    const [px, py] = map.toPx(evalExpr(obj.x, env), evalExpr(obj.y, env));
                    ctx.fillStyle = color || '#263238';
                    ctx.font = '750 12px sans-serif';
                    ctx.fillText(obj.text || '', px, py);
                }
            });

            // 3. 散佈圖點
            scatterPts.forEach((pt, idx) => {
                const [px, py] = map.toPx(pt[0], pt[1]);
                ctx.fillStyle = '#0b76d1';
                ctx.beginPath(); ctx.arc(px, py, 6.5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
                ctx.fillStyle = '#263238'; ctx.font = '700 10.5px sans-serif';
                ctx.fillText(`P${idx + 1}`, px + 8, py - 6);
            });

            // 4. 控制點 (可拖曳)
            (cfg.points || []).forEach(p => {
                const st = pointsState[p.id];
                const [px, py] = map.toPx(st.x, st.y);
                const c = p.color || '#d16a5d';
                ctx.save();
                ctx.fillStyle = c;
                ctx.beginPath(); ctx.arc(px, py, p.draggable ? 7 : 5, 0, Math.PI * 2); ctx.fill();
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
                if (p.label) {
                    ctx.fillStyle = '#1e293b';
                    ctx.font = '800 12px sans-serif';
                    ctx.fillText(`${p.label}(${Number(st.x.toFixed(1))}, ${Number(st.y.toFixed(1))})`, px + 9, py - 8);
                }
                ctx.restore();
            });

            updateReadouts(env);
        }

        function drawNumberLineScene(ctx, w, h, env, map) {
            const cy = h * 0.55;
            const [xMin] = map.toMath(0, 0);
            const [xMax] = map.toMath(w, 0);

            ctx.strokeStyle = '#475569';
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.moveTo(16, cy); ctx.lineTo(w - 16, cy); ctx.stroke();
            drawArrow(ctx, w - 30, cy, w - 12, cy, '#475569', 2.2);

            const step = pickNiceStep(xMax - xMin);
            const startX = Math.floor(xMin / step) * step;
            ctx.font = '700 11.5px ui-monospace, monospace';
            ctx.fillStyle = '#64748b';
            for (let gx = startX; gx <= xMax; gx += step) {
                const [px] = map.toPx(gx, 0);
                if (px < 24 || px > w - 24) continue;
                ctx.beginPath(); ctx.moveTo(px, cy - 6); ctx.lineTo(px, cy + 6); ctx.stroke();
                ctx.fillText(Number(gx.toFixed(2)), px - 5, cy + 22);
            }

            (cfg.objects || []).forEach(obj => {
                if (obj.type === 'interval') {
                    const a = evalExpr(obj.from, env);
                    const b = evalExpr(obj.to, env);
                    const [pa] = map.toPx(a, 0);
                    const [pb] = map.toPx(b, 0);
                    const yOff = cy - 16;
                    ctx.strokeStyle = obj.color || '#0b76d1';
                    ctx.lineWidth = 4;
                    ctx.beginPath(); ctx.moveTo(Math.max(18, pa), yOff); ctx.lineTo(Math.min(w - 18, pb), yOff); ctx.stroke();

                    [
                        { x: a, px: pa, open: obj.openLeft },
                        { x: b, px: pb, open: obj.openRight }
                    ].forEach(end => {
                        if (end.px >= 16 && end.px <= w - 16 && Number.isFinite(end.x)) {
                            ctx.beginPath();
                            ctx.arc(end.px, yOff, 5.5, 0, Math.PI * 2);
                            ctx.fillStyle = end.open ? '#ffffff' : (obj.color || '#0b76d1');
                            ctx.fill();
                            ctx.lineWidth = 2.2;
                            ctx.stroke();
                        }
                    });
                }
            });
        }

        function updateReadouts(env) {
            if (!readoutsGrid) return;
            readoutsGrid.innerHTML = (cfg.readouts || []).map(r => {
                const val = evalExpr(r.expr, env);
                let formatted = '--';
                if (Number.isFinite(val)) {
                    formatted = Math.abs(val - Math.round(val)) < 1e-4 ? String(Math.round(val)) : val.toFixed(2);
                } else if (r.fallback) {
                    formatted = r.fallback;
                }
                return `
                    <div class="mv-readout-pill">
                        <span class="mv-readout-label">${r.label}</span>
                        <span class="mv-readout-val">${formatted}${r.unit ? ' ' + r.unit : ''}</span>
                    </div>
                `;
            }).join('');
        }

        function pickNiceStep(span) {
            const raw = span / 8;
            const mag = Math.pow(10, Math.floor(Math.log10(raw)));
            const norm = raw / mag;
            if (norm < 1.5) return mag;
            if (norm < 3.5) return 2 * mag;
            if (norm < 7.5) return 5 * mag;
            return 10 * mag;
        }

        // 互動拖曳控制（點位拖曳、散佈點拖曳、畫布平移與滾輪縮放）
        let dragTarget = null;
        let panStart = null;

        canvas.addEventListener('pointerdown', (e) => {
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const map = getMapping(canvas.clientWidth, canvas.clientHeight);

            // 檢查控制點
            for (const p of (cfg.points || [])) {
                if (!p.draggable) continue;
                const st = pointsState[p.id];
                const [ptPx, ptPy] = map.toPx(st.x, st.y);
                if (Math.hypot(px - ptPx, py - ptPy) <= 18) {
                    dragTarget = { kind: 'point', def: p };
                    canvas.setPointerCapture?.(e.pointerId);
                    return;
                }
            }

            // 檢查散佈點
            if (cfg.scatterDraggable) {
                for (let i = 0; i < scatterPts.length; i++) {
                    const [ptPx, ptPy] = map.toPx(scatterPts[i][0], scatterPts[i][1]);
                    if (Math.hypot(px - ptPx, py - ptPy) <= 18) {
                        dragTarget = { kind: 'scatter', index: i };
                        canvas.setPointerCapture?.(e.pointerId);
                        return;
                    }
                }
            }

            panStart = { px, py, cx: view.cx, cy: view.cy };
            canvas.setPointerCapture?.(e.pointerId);
        });

        canvas.addEventListener('pointermove', (e) => {
            const rect = canvas.getBoundingClientRect();
            const px = e.clientX - rect.left;
            const py = e.clientY - rect.top;
            const map = getMapping(canvas.clientWidth, canvas.clientHeight);

            if (dragTarget) {
                let [mx, my] = map.toMath(px, py);
                if (dragTarget.kind === 'point') {
                    const p = dragTarget.def;
                    const snap = p.snap || 0.25;
                    mx = Math.round(mx / snap) * snap;
                    my = Math.round(my / snap) * snap;
                    if (p.constraint) {
                        if (p.constraint.minX !== undefined) mx = Math.max(p.constraint.minX, mx);
                        if (p.constraint.maxX !== undefined) mx = Math.min(p.constraint.maxX, mx);
                        if (p.constraint.minY !== undefined) my = Math.max(p.constraint.minY, my);
                        if (p.constraint.maxY !== undefined) my = Math.min(p.constraint.maxY, my);
                    }
                    pointsState[p.id] = { x: mx, y: my };
                } else if (dragTarget.kind === 'scatter') {
                    scatterPts[dragTarget.index] = [Math.round(mx * 4) / 4, Math.round(my * 4) / 4];
                }
                draw();
                return;
            }

            if (panStart) {
                const dx = (px - panStart.px) / map.sx;
                const dy = (py - panStart.py) / map.sy;
                view.cx = panStart.cx - dx;
                view.cy = panStart.cy + dy;
                draw();
            }
        });

        const endDrag = () => { dragTarget = null; panStart = null; };
        canvas.addEventListener('pointerup', endDrag);
        canvas.addEventListener('pointercancel', endDrag);

        canvas.addEventListener('wheel', (e) => {
            e.preventDefault();
            const factor = e.deltaY > 0 ? 1.12 : 0.89;
            view.spanX = Math.max(2, Math.min(120, view.spanX * factor));
            view.spanY = Math.max(2, Math.min(120, view.spanY * factor));
            draw();
        }, { passive: false });

        overlayTools.querySelector('[data-act="reset"]').onclick = () => {
            view.cx = (initXRange[0] + initXRange[1]) / 2;
            view.cy = (initYRange[0] + initYRange[1]) / 2;
            view.spanX = initXRange[1] - initXRange[0];
            view.spanY = initYRange[1] - initYRange[0];
            draw();
        };

        const ro = 'ResizeObserver' in window ? new ResizeObserver(draw) : null;
        if (ro) ro.observe(shell);
        draw();

        return {
            setStepState: (patch) => {
                stepState = { ...stepState, ...(patch || {}) };
                draw();
            },
            destroy: () => {
                if (ro) ro.disconnect();
            }
        };
    }

    // =========================================================
    // 2. 通用 3D 空間幾何與圓錐截面引擎 (space3d)
    // =========================================================
    function ensureThreeLoaded() {
        if (window.THREE && window.THREE.OrbitControls) return Promise.resolve(window.THREE);
        if (threeLoadPromise) return threeLoadPromise;

        threeLoadPromise = new Promise((resolve) => {
            const loadControls = () => {
                if (window.THREE && window.THREE.OrbitControls) { resolve(window.THREE); return; }
                const s2 = document.createElement('script');
                s2.src = ORBIT_JS_URL;
                s2.onload = () => resolve(window.THREE || null);
                s2.onerror = () => resolve(null);
                document.head.appendChild(s2);
            };

            if (window.THREE) { loadControls(); return; }
            const s1 = document.createElement('script');
            s1.src = THREE_JS_URL;
            s1.onload = loadControls;
            s1.onerror = () => resolve(null);
            document.head.appendChild(s1);
        });
        return threeLoadPromise;
    }

    // 數學座標 (x, y, z [朝上]) -> Three.js 座標 (x, z, -y)
    function m3(x, y, z) {
        return new window.THREE.Vector3(x, z, -y);
    }

    function mountSpace3D(container, cfg) {
        const root = document.createElement('div');
        root.className = 'mv-root';

        const shell = document.createElement('div');
        shell.className = 'mv-canvas-shell dark-3d';
        shell.innerHTML = `<div style="color:#94a3b8;display:flex;align-items:center;justify-content:center;height:100%;font-size:13px;font-weight:700;">正在啟動 3D 空間引擎...</div>`;
        root.appendChild(shell);

        const params = {};
        (cfg.sliders || []).forEach(s => { params[s.id] = Number(s.value); });

        let readoutsGrid = null;
        if (cfg.sliders && cfg.sliders.length > 0) {
            const slidersGrid = document.createElement('div');
            slidersGrid.className = 'mv-sliders-grid';
            cfg.sliders.forEach(s => {
                const box = document.createElement('div');
                box.className = 'mv-slider-box';
                const unit = s.unit ? ` ${s.unit}` : '';
                box.innerHTML = `
                    <div class="mv-slider-top">
                        <span>${s.label}</span>
                        <span class="mv-slider-val">${params[s.id]}${unit}</span>
                    </div>
                    <input type="range" min="${s.min}" max="${s.max}" step="${s.step || 0.5}" value="${params[s.id]}">
                `;
                const inp = box.querySelector('input');
                const badge = box.querySelector('.mv-slider-val');
                inp.addEventListener('input', () => {
                    params[s.id] = parseFloat(inp.value);
                    badge.textContent = `${params[s.id]}${unit}`;
                    rebuildObjects();
                });
                slidersGrid.appendChild(box);
            });
            root.appendChild(slidersGrid);
        }

        if (cfg.readouts && cfg.readouts.length > 0) {
            readoutsGrid = document.createElement('div');
            readoutsGrid.className = 'mv-readouts-grid';
            root.appendChild(readoutsGrid);
        }

        container.innerHTML = '';
        container.appendChild(root);

        let renderer = null, scene = null, camera = null, controls = null, dynGroup = null, rafId = null, ro = null;
        let stepState = {};

        function rebuildObjects() {
            if (!scene || !dynGroup || !window.THREE) return;
            const THREE = window.THREE;
            while (dynGroup.children.length > 0) dynGroup.remove(dynGroup.children[0]);

            const env = { ...params, ...stepState };

            (cfg.objects || []).forEach(obj => {
                if (obj.showStep !== undefined && stepState.activeStep !== undefined && stepState.activeStep < obj.showStep) {
                    return;
                }
                const col = obj.color || '#38bdf8';

                if (obj.type === 'vector3d') {
                    const f = (obj.from || [0, 0, 0]).map(v => evalExpr(v, env));
                    const t = obj.to.map(v => evalExpr(v, env));
                    const start = m3(f[0], f[1], f[2]);
                    const end = m3(t[0], t[1], t[2]);
                    const dir = new THREE.Vector3().subVectors(end, start);
                    const len = dir.length();
                    if (len > 0.05) {
                        dynGroup.add(new THREE.ArrowHelper(dir.normalize(), start, len, new THREE.Color(col), Math.min(0.8, len * 0.22), 0.32));
                    }
                } else if (obj.type === 'segment3d') {
                    const f = obj.from.map(v => evalExpr(v, env));
                    const t = obj.to.map(v => evalExpr(v, env));
                    const geo = new THREE.BufferGeometry().setFromPoints([m3(f[0], f[1], f[2]), m3(t[0], t[1], t[2])]);
                    dynGroup.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(col) })));
                } else if (obj.type === 'point3d') {
                    const p = obj.pos.map(v => evalExpr(v, env));
                    const mesh = new THREE.Mesh(
                        new THREE.SphereGeometry(0.18, 20, 20),
                        new THREE.MeshBasicMaterial({ color: new THREE.Color(col) })
                    );
                    mesh.position.copy(m3(p[0], p[1], p[2]));
                    dynGroup.add(mesh);
                } else if (obj.type === 'plane3d') {
                    const a = evalExpr(obj.a, env);
                    const b = evalExpr(obj.b, env);
                    const c = evalExpr(obj.c, env);
                    const d = evalExpr(obj.d, env);
                    const norm = m3(a, b, c);
                    const normLen = norm.length();
                    if (normLen > 1e-6) {
                        const sz = obj.size || 8;
                        const planeMesh = new THREE.Mesh(
                            new THREE.PlaneGeometry(sz, sz),
                            new THREE.MeshBasicMaterial({
                                color: new THREE.Color(col),
                                side: THREE.DoubleSide,
                                transparent: true,
                                opacity: obj.opacity ?? 0.35
                            })
                        );
                        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), norm.clone().normalize());
                        planeMesh.quaternion.copy(q);
                        const scale = d / (a * a + b * b + c * c);
                        planeMesh.position.copy(m3(a * scale, b * scale, c * scale));
                        dynGroup.add(planeMesh);
                    }
                } else if (obj.type === 'conicSection') {
                    const angleDeg = evalExpr(obj.angleDeg, env);
                    const offset = evalExpr(obj.offset ?? 1.2, env);
                    const coneH = 4.2;
                    const tanBeta = Math.tan(Math.PI / 6); // 30 deg half-apex angle -> generator slope 60 deg
                    const coneR = coneH * tanBeta;

                    const coneMat = new THREE.MeshPhongMaterial({
                        color: 0x38bdf8, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false
                    });
                    const upper = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 48, 1, true), coneMat);
                    upper.rotation.x = Math.PI;
                    upper.position.y = coneH / 2;
                    const lower = new THREE.Mesh(new THREE.ConeGeometry(coneR, coneH, 48, 1, true), coneMat);
                    lower.position.y = -coneH / 2;
                    dynGroup.add(upper, lower);

                    // 截平面 (math: z = m * x + offset)
                    const mSlope = Math.tan(THREE.MathUtils.degToRad(angleDeg));
                    const pMesh = new THREE.Mesh(
                        new THREE.PlaneGeometry(9, 9),
                        new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
                    );
                    const pNorm = m3(-mSlope, 0, 1).normalize();
                    pMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), pNorm);
                    pMesh.position.copy(m3(0, 0, offset));
                    dynGroup.add(pMesh);

                    // 精確計算圓錐與截平面交線
                    const posCurve = [];
                    const negCurve = [];
                    for (let x = -4.2; x <= 4.2; x += 0.04) {
                        const z = mSlope * x + offset;
                        if (Math.abs(z) > coneH) continue;
                        const ySq = (z * tanBeta) * (z * tanBeta) - x * x;
                        if (ySq >= 0) {
                            const y = Math.sqrt(ySq);
                            posCurve.push(m3(x, y, z));
                            negCurve.push(m3(x, -y, z));
                        }
                    }
                    const lineMat = new THREE.LineBasicMaterial({ color: 0xfacc15 });
                    if (posCurve.length >= 2) dynGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(posCurve), lineMat));
                    if (negCurve.length >= 2) dynGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(negCurve), lineMat));
                } else if (obj.type === 'sphereGeo') {
                    const R = evalExpr(obj.r ?? 3.2, env);
                    const lat = THREE.MathUtils.degToRad(evalExpr(obj.latDeg ?? 23.5, env));
                    const lon = THREE.MathUtils.degToRad(evalExpr(obj.lonDeg ?? 121, env));

                    const sMesh = new THREE.Mesh(
                        new THREE.SphereGeometry(R, 36, 36),
                        new THREE.MeshPhongMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.25, wireframe: false })
                    );
                    dynGroup.add(sMesh);

                    const addRing = (rRing, yHeight, hex) => {
                        const pts = [];
                        for (let i = 0; i <= 72; i++) {
                            const th = (i / 72) * Math.PI * 2;
                            pts.push(m3(rRing * Math.cos(th), rRing * Math.sin(th), yHeight));
                        }
                        dynGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: hex })));
                    };
                    addRing(R + 0.02, 0, 0xf8fafc); // 赤道大圓
                    addRing(R * Math.cos(lat) + 0.02, R * Math.sin(lat), 0xfbbf24); // 緯度小圓

                    const px = R * Math.cos(lat) * Math.cos(lon);
                    const py = R * Math.cos(lat) * Math.sin(lon);
                    const pz = R * Math.sin(lat);
                    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
                    dot.position.copy(m3(px, py, pz));
                    dynGroup.add(dot);
                }
            });

            if (readoutsGrid) {
                readoutsGrid.innerHTML = (cfg.readouts || []).map(r => {
                    const val = evalExpr(r.expr, env);
                    const txt = Number.isFinite(val) ? (Math.abs(val - Math.round(val)) < 1e-4 ? String(Math.round(val)) : val.toFixed(2)) : (r.fallback || '--');
                    return `
                        <div class="mv-readout-pill">
                            <span class="mv-readout-label">${r.label}</span>
                            <span class="mv-readout-val">${txt}${r.unit ? ' ' + r.unit : ''}</span>
                        </div>
                    `;
                }).join('');
            }
        }

        ensureThreeLoaded().then((THREE) => {
            if (!THREE || !shell.isConnected) return;
            shell.innerHTML = '';

            const w = shell.clientWidth || 560;
            const h = shell.clientHeight || 360;

            scene = new THREE.Scene();
            camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 200);
            camera.position.set(7.5, 6.2, 8.5);

            renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
            renderer.setPixelRatio(window.devicePixelRatio || 1);
            renderer.setSize(w, h);
            shell.appendChild(renderer.domElement);

            scene.add(new THREE.AmbientLight(0xffffff, 0.72));
            const dl = new THREE.DirectionalLight(0xffffff, 0.65);
            dl.position.set(8, 12, 10);
            scene.add(dl);

            // 基準格線與座標軸 (X紅, Y綠, Z藍朝上)
            const grid = new THREE.GridHelper(10, 10, 0x334155, 0x1e293b);
            scene.add(grid);

            const makeAxis = (to, hex) => {
                const geo = new THREE.BufferGeometry().setFromPoints([m3(0, 0, 0), m3(to[0], to[1], to[2])]);
                scene.add(new THREE.Line(geo, new THREE.LineBasicMaterial({ color: hex })));
            };
            makeAxis([5, 0, 0], 0xef4444);
            makeAxis([0, 5, 0], 0x22c55e);
            makeAxis([0, 0, 5], 0x38bdf8);

            dynGroup = new THREE.Group();
            scene.add(dynGroup);

            controls = new THREE.OrbitControls(camera, renderer.domElement);
            controls.enableDamping = true;

            rebuildObjects();

            const anim = () => {
                rafId = requestAnimationFrame(anim);
                controls.update();
                renderer.render(scene, camera);
            };
            anim();

            ro = 'ResizeObserver' in window ? new ResizeObserver(() => {
                const nw = shell.clientWidth || 560;
                const nh = shell.clientHeight || 360;
                camera.aspect = nw / nh;
                camera.updateProjectionMatrix();
                renderer.setSize(nw, nh);
            }) : null;
            if (ro) ro.observe(shell);
        });

        return {
            setStepState: (patch) => {
                stepState = { ...stepState, ...(patch || {}) };
                rebuildObjects();
            },
            destroy: () => {
                if (rafId) cancelAnimationFrame(rafId);
                if (ro) ro.disconnect();
                if (renderer) renderer.dispose();
            }
        };
    }

    // =========================================================
    // 3. 通用機率與統計模擬引擎 (probsim)
    // =========================================================
    function mountProbSim(container, cfg) {
        const sub = cfg.subtype || 'binomial';
        const root = document.createElement('div');
        root.className = 'mv-root';

        if (sub === 'pascal') {
            const maxN = cfg.rows || 8;
            let selN = 4, selK = 2;

            const card = document.createElement('div');
            card.className = 'mv-prob-card';
            const pascalBox = document.createElement('div');
            pascalBox.className = 'mv-pascal-wrap';
            const infoBox = document.createElement('div');
            infoBox.className = 'mv-readouts-grid';

            const comb = (n, k) => {
                let res = 1;
                for (let i = 1; i <= k; i++) res = (res * (n - i + 1)) / i;
                return Math.round(res);
            };

            const renderPascal = () => {
                pascalBox.innerHTML = '';
                for (let n = 0; n <= maxN; n++) {
                    const row = document.createElement('div');
                    row.className = 'mv-pascal-row';
                    for (let k = 0; k <= n; k++) {
                        const btn = document.createElement('button');
                        btn.type = 'button';
                        const isSel = n === selN && k === selK;
                        const isParent = n === selN - 1 && (k === selK - 1 || k === selK);
                        btn.className = `mv-pascal-cell ${isSel ? 'active' : (isParent ? 'parent-hit' : '')}`;
                        btn.textContent = comb(n, k);
                        btn.onclick = () => { selN = n; selK = k; renderPascal(); };
                        row.appendChild(btn);
                    }
                    pascalBox.appendChild(row);
                }
                const cVal = comb(selN, selK);
                const formulaText = (selN > 0 && selK > 0 && selK < selN)
                    ? `C(${selN - 1},${selK - 1}) + C(${selN - 1},${selK}) = ${comb(selN - 1, selK - 1)} + ${comb(selN - 1, selK)}`
                    : '邊界係數恆為 1';
                infoBox.innerHTML = `
                    <div class="mv-readout-pill"><span class="mv-readout-label">選取組合數</span><span class="mv-readout-val">C(${selN}, ${selK}) = ${cVal}</span></div>
                    <div class="mv-readout-pill"><span class="mv-readout-label">巴斯卡恆等式</span><span class="mv-readout-val" style="font-size:13px;">${formulaText}</span></div>
                `;
            };

            card.appendChild(pascalBox);
            card.appendChild(infoBox);
            root.appendChild(card);
            container.innerHTML = '';
            container.appendChild(root);
            renderPascal();
            return { setStepState: () => {}, destroy: () => {} };
        }

        if (sub === 'bayes') {
            const pState = { pA: 0.05, pB_A: 0.90, pB_notA: 0.10 };
            const card = document.createElement('div');
            card.className = 'mv-prob-card';
            card.innerHTML = `
                <div class="mv-sliders-grid">
                    <div class="mv-slider-box">
                        <div class="mv-slider-top"><span>盛行率 / 先驗 P(A)</span><span class="mv-slider-val" id="pb-v1">5%</span></div>
                        <input type="range" id="pb-s1" min="1" max="50" step="1" value="5">
                    </div>
                    <div class="mv-slider-box">
                        <div class="mv-slider-top"><span>真陽性率 P(B|A)</span><span class="mv-slider-val" id="pb-v2">90%</span></div>
                        <input type="range" id="pb-s2" min="50" max="99" step="1" value="90">
                    </div>
                    <div class="mv-slider-box">
                        <div class="mv-slider-top"><span>偽陽性率 P(B|A')</span><span class="mv-slider-val" id="pb-v3">10%</span></div>
                        <input type="range" id="pb-s3" min="1" max="40" step="1" value="10">
                    </div>
                </div>
                <table class="mv-bayes-table" id="pb-table"></table>
                <div class="mv-readouts-grid" id="pb-readouts"></div>
            `;
            root.appendChild(card);
            container.innerHTML = '';
            container.appendChild(root);

            const updateBayes = () => {
                pState.pA = parseInt(card.querySelector('#pb-s1').value, 10) / 100;
                pState.pB_A = parseInt(card.querySelector('#pb-s2').value, 10) / 100;
                pState.pB_notA = parseInt(card.querySelector('#pb-s3').value, 10) / 100;

                card.querySelector('#pb-v1').textContent = `${Math.round(pState.pA * 100)}%`;
                card.querySelector('#pb-v2').textContent = `${Math.round(pState.pB_A * 100)}%`;
                card.querySelector('#pb-v3').textContent = `${Math.round(pState.pB_notA * 100)}%`;

                const pop = 10000;
                const tp = Math.round(pop * pState.pA * pState.pB_A);
                const fn = Math.round(pop * pState.pA * (1 - pState.pB_A));
                const fp = Math.round(pop * (1 - pState.pA) * pState.pB_notA);
                const tn = pop - tp - fn - fp;
                const posTot = tp + fp;
                const postPct = posTot > 0 ? ((tp / posTot) * 100).toFixed(1) : '0.0';

                card.querySelector('#pb-table').innerHTML = `
                    <thead><tr><th>以 10,000 人樣本估計</th><th>事件 A 發生</th><th>事件 A' 未發生</th><th>合計</th></tr></thead>
                    <tbody>
                        <tr><td><strong>檢測陽性 (B)</strong></td><td style="color:#166534;font-weight:800;">${tp}</td><td style="color:#b91c1c;font-weight:800;">${fp}</td><td><strong>${posTot}</strong></td></tr>
                        <tr><td><strong>檢測陰性 (B')</strong></td><td>${fn}</td><td>${tn}</td><td>${fn + tn}</td></tr>
                    </tbody>
                `;
                card.querySelector('#pb-readouts').innerHTML = `
                    <div class="mv-readout-pill"><span class="mv-readout-label">總陽性機率 P(B)</span><span class="mv-readout-val">${((posTot / pop) * 100).toFixed(2)}%</span></div>
                    <div class="mv-readout-pill"><span class="mv-readout-label">貝氏後驗機率 P(A|B)</span><span class="mv-readout-val">${postPct}%</span></div>
                `;
            };

            ['#pb-s1', '#pb-s2', '#pb-s3'].forEach(sel => card.querySelector(sel).addEventListener('input', updateBayes));
            updateBayes();
            return { setStepState: () => {}, destroy: () => {} };
        }

        // 預設：二項分布抽樣模擬 (binomial)
        const bState = { n: cfg.n || 10, p: cfg.p || 0.5, simCounts: null, trials: 0 };
        const card = document.createElement('div');
        card.className = 'mv-prob-card';
        card.innerHTML = `
            <div class="mv-sliders-grid">
                <div class="mv-slider-box">
                    <div class="mv-slider-top"><span>重複試驗次數 (n)</span><span class="mv-slider-val" id="bn-vn">${bState.n}</span></div>
                    <input type="range" id="bn-sn" min="2" max="20" step="1" value="${bState.n}">
                </div>
                <div class="mv-slider-box">
                    <div class="mv-slider-top"><span>單次成功機率 (p)</span><span class="mv-slider-val" id="bn-vp">${bState.p}</span></div>
                    <input type="range" id="bn-sp" min="0.1" max="0.9" step="0.05" value="${bState.p}">
                </div>
            </div>
            <div class="mv-prob-actions">
                <span style="font-size:12.5px;font-weight:750;color:#60717d;">藍色為理論機率，橘色為電腦模擬相對頻率</span>
                <button type="button" class="mv-btn-sim" id="bn-run">模擬 10,000 次實驗</button>
            </div>
            <div class="mv-canvas-shell" style="height:240px;"><canvas id="bn-canvas"></canvas></div>
            <div class="mv-readouts-grid" id="bn-readouts"></div>
        `;
        root.appendChild(card);
        container.innerHTML = '';
        container.appendChild(root);

        const comb = (n, k) => {
            let r = 1;
            for (let i = 1; i <= k; i++) r = (r * (n - i + 1)) / i;
            return r;
        };

        const drawBinomial = () => {
            const canvas = card.querySelector('#bn-canvas');
            const dpr = window.devicePixelRatio || 1;
            const w = canvas.clientWidth || 520;
            const h = canvas.clientHeight || 240;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            const ctx = canvas.getContext('2d');
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            const n = bState.n, p = bState.p;
            const theo = [];
            let maxProb = 0.05;
            for (let k = 0; k <= n; k++) {
                const pr = comb(n, k) * Math.pow(p, k) * Math.pow(1 - p, n - k);
                theo.push(pr);
                if (pr > maxProb) maxProb = pr;
            }
            if (bState.simCounts) {
                for (let k = 0; k <= n; k++) {
                    const emp = bState.simCounts[k] / bState.trials;
                    if (emp > maxProb) maxProb = emp;
                }
            }

            const padL = 26, padR = 16, padT = 18, padB = 26;
            const plotW = w - padL - padR;
            const plotH = h - padT - padB;
            const colW = plotW / (n + 1);

            for (let k = 0; k <= n; k++) {
                const x = padL + k * colW;
                const bh = (theo[k] / (maxProb * 1.12)) * plotH;
                const bw = bState.simCounts ? colW * 0.36 : colW * 0.62;
                ctx.fillStyle = '#0b76d1';
                ctx.fillRect(x + colW * 0.14, h - padB - bh, bw, bh);

                if (bState.simCounts) {
                    const emp = bState.simCounts[k] / bState.trials;
                    const eh = (emp / (maxProb * 1.12)) * plotH;
                    ctx.fillStyle = '#e49b32';
                    ctx.fillRect(x + colW * 0.52, h - padB - eh, bw, eh);
                }

                ctx.fillStyle = '#60717d';
                ctx.font = '700 10px monospace';
                ctx.textAlign = 'center';
                ctx.fillText(String(k), x + colW / 2, h - 8);
            }

            const expVal = (n * p).toFixed(2);
            const stdVal = Math.sqrt(n * p * (1 - p)).toFixed(2);
            let simMean = '--';
            if (bState.simCounts) {
                let sum = 0;
                for (let k = 0; k <= n; k++) sum += k * bState.simCounts[k];
                simMean = (sum / bState.trials).toFixed(2);
            }

            card.querySelector('#bn-readouts').innerHTML = `
                <div class="mv-readout-pill"><span class="mv-readout-label">理論期望值 E(X)=np</span><span class="mv-readout-val">${expVal}</span></div>
                <div class="mv-readout-pill"><span class="mv-readout-label">理論標準差 σ</span><span class="mv-readout-val">${stdVal}</span></div>
                <div class="mv-readout-pill"><span class="mv-readout-label">模擬平均成功次數</span><span class="mv-readout-val">${simMean}</span></div>
            `;
        };

        card.querySelector('#bn-sn').addEventListener('input', (e) => {
            bState.n = parseInt(e.target.value, 10);
            bState.simCounts = null;
            card.querySelector('#bn-vn').textContent = bState.n;
            drawBinomial();
        });
        card.querySelector('#bn-sp').addEventListener('input', (e) => {
            bState.p = parseFloat(e.target.value);
            bState.simCounts = null;
            card.querySelector('#bn-vp').textContent = bState.p;
            drawBinomial();
        });
        card.querySelector('#bn-run').addEventListener('click', () => {
            const trials = 10000;
            const counts = Array(bState.n + 1).fill(0);
            for (let t = 0; t < trials; t++) {
                let succ = 0;
                for (let i = 0; i < bState.n; i++) if (Math.random() < bState.p) succ++;
                counts[succ]++;
            }
            bState.simCounts = counts;
            bState.trials = trials;
            drawBinomial();
        });

        drawBinomial();
        return { setStepState: () => {}, destroy: () => {} };
    }

    // =========================================================
    // 4. 統一掛載進入點
    // =========================================================
    function mount(containerEl, widgetConfig) {
        if (!containerEl || !widgetConfig) return null;
        injectVisualStyles();

        if (widgetConfig.type === 'space3d') return mountSpace3D(containerEl, widgetConfig);
        if (widgetConfig.type === 'probsim') return mountProbSim(containerEl, widgetConfig);
        return mountGraph2D(containerEl, widgetConfig);
    }

    window.MathVisuals = { mount };
})();