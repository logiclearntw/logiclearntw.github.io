/**
 * 樂知學 - 全站通用元件、智慧過渡載入動畫、PWA 支援與純雲端資料庫引擎 (js/components.js)
 * 原則：所有個人學習進度 (簽到、書架、下載、最愛、錯題、筆記) 100% 僅存於 Supabase，
 * 瀏覽器 localStorage 僅保留裝置個別設定 (公告已讀、顯示偏好等)。
 */

(function () {
    const CURRENT_SCRIPT_SRC = document.currentScript ? document.currentScript.getAttribute('src') || '' : '';
    const LOADER_DELAY_MS = 280; // 超過 280ms 才顯示翻書過渡動畫，快速載入直接通過
    let supabaseInitPromise = null;

    let resolveAuthReady = null;
    const authReadyPromise = new Promise((resolve) => {
        resolveAuthReady = resolve;
    });
    let resolvedAuthPayload = null;

    const LOADER_SVG_HTML = `
        <div class="loader-logo-wrap">
            <svg class="loader-logo-svg" viewBox="0 0 240 212" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                <g class="book-page page-outer-left">
                    <path d="M 0,27 C 82,25 152,74 144,180 L 120,208 C 86,174 42,164 0,171 Z" fill="#0280FF" />
                </g>
                <g class="book-page page-inner-left">
                    <path d="M 28,0 C 96,9 162,72 158,181 Q 140,196 120,208 C 94,164 62,145 28,143 Z" fill="#6FD8FF" fill-opacity="0.72" />
                </g>
                <g class="book-page page-inner-right">
                    <path d="M 212,0 C 144,9 82,66 82,162 C 95,176 108,190 120,208 C 146,166 178,146 212,143 Z" fill="#35B7FF" fill-opacity="0.76" />
                    <path d="M 212,28 C 154,40 105,82 96,175 L 120,208 C 146,166 178,146 212,143 Z" fill="#9BE4FF" fill-opacity="0.58" />
                </g>
                <g class="book-page page-outer-right">
                    <path d="M 223,27 L 240,27 L 240,171 C 198,164 154,174 120,208 Q 134,191 144,180 C 172,162 198,154 223,154 Z" fill="#8FE0FF" />
                </g>
            </svg>
        </div>
        <div class="loader-shadow"></div>
        <div class="loader-progress"><div class="loader-progress-bar"></div></div>
        <p class="loader-text" id="site-loader-text">LOADING</p>
    `;

    // =========================================================
    // 0. 智慧過渡翻書載入動畫 (快載直接略過、慢載平滑過渡)
    // =========================================================
    let loaderDone = false;
    let loaderShowTimer = null;

    function ensureSiteLoader() {
        if (!document.body) return null;
        let loader = document.getElementById('site-loader');
        if (!loader) {
            loader = document.createElement('div');
            loader.id = 'site-loader';
            // 預設隱藏，避免快速頁面無謂閃爍
            loader.className = 'site-loader is-hidden';
            loader.setAttribute('role', 'status');
            loader.setAttribute('aria-live', 'polite');
            loader.setAttribute('aria-label', '網頁載入中');
            loader.innerHTML = LOADER_SVG_HTML;
            document.body.prepend(loader);
        }
        return loader;
    }

    function hideSiteLoader() {
        loaderDone = true;
        if (loaderShowTimer) {
            clearTimeout(loaderShowTimer);
            loaderShowTimer = null;
        }
        const loader = document.getElementById('site-loader');
        if (loader) {
            loader.classList.add('is-hidden');
        }
    }

    function showSiteLoader(customText = 'LOADING') {
        const loader = ensureSiteLoader();
        if (!loader) return;
        loaderDone = false;
        if (loaderShowTimer) {
            clearTimeout(loaderShowTimer);
            loaderShowTimer = null;
        }
        const txt = document.getElementById('site-loader-text');
        if (txt) txt.textContent = customText;
        loader.classList.remove('is-hidden');
    }

    const LogicLoader = {
        show: showSiteLoader,
        hide: hideSiteLoader
    };
    window.LogicLoader = LogicLoader;

    // 防止瀏覽器返回 (bfcache) 時遮罩卡住
    window.addEventListener('pageshow', (e) => {
        if (e.persisted) hideSiteLoader();
    });

    function setupSmartLoaderWatcher() {
        const loader = ensureSiteLoader();
        if (!loader) return;

        const loadingStateEl = document.getElementById('loading-state');

        if (loadingStateEl) {
            const isDone = () => {
                const style = window.getComputedStyle(loadingStateEl);
                if (style.display === 'none' || loadingStateEl.style.display === 'none') return true;
                const hasErrorNode = Boolean(loadingStateEl.querySelector('[style*="danger"], [style*="red"]'));
                const txt = (loadingStateEl.textContent || '').trim();
                return hasErrorNode || /(失敗|異常|逾時|錯誤)/.test(txt);
            };

            if (isDone()) {
                hideSiteLoader();
                return;
            }

            // 只有真正載入超過 280ms 才淡入過渡動畫
            loaderShowTimer = setTimeout(() => {
                if (!loaderDone && !isDone()) {
                    loader.classList.remove('is-hidden');
                }
            }, LOADER_DELAY_MS);

            const observer = new MutationObserver(() => {
                if (isDone()) {
                    observer.disconnect();
                    hideSiteLoader();
                }
            });
            observer.observe(loadingStateEl, {
                attributes: true,
                attributeFilter: ['style', 'class'],
                childList: true,
                subtree: true
            });

            // 10 秒安全保險逾時
            setTimeout(() => {
                observer.disconnect();
                hideSiteLoader();
            }, 10000);
        } else {
            // 無 #loading-state 的頁面僅在資源載入超過 280ms 時顯示，載入快就直接放行
            if (document.readyState === 'complete') {
                hideSiteLoader();
                return;
            }

            loaderShowTimer = setTimeout(() => {
                if (!loaderDone && document.readyState !== 'complete') {
                    loader.classList.remove('is-hidden');
                }
            }, LOADER_DELAY_MS);

            window.addEventListener('load', hideSiteLoader, { once: true });
        }
    }

    function applyPwaSupport() {
        const head = document.head;
        if (head) {
            const ensureMeta = (name, content) => {
                if (!head.querySelector(`meta[name="${name}"]`)) {
                    const m = document.createElement('meta');
                    m.name = name;
                    m.content = content;
                    head.appendChild(m);
                }
            };

            const ensureLink = (rel, href) => {
                if (!head.querySelector(`link[rel="${rel}"]`)) {
                    const l = document.createElement('link');
                    l.rel = rel;
                    l.href = href;
                    head.appendChild(l);
                }
            };

            ensureMeta('mobile-web-app-capable', 'yes');
            ensureMeta('apple-mobile-web-app-capable', 'yes');
            ensureMeta('apple-mobile-web-app-status-bar-style', 'default');
            ensureMeta('apple-mobile-web-app-title', '樂知學');
            ensureLink('manifest', '/manifest.json');
            ensureLink('apple-touch-icon', '/images/icon-192.png');
        }

        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch((err) => {
                    console.warn('Service Worker 註冊略過:', err);
                });
            });
        }
    }

    // 清除舊版曾殘留在瀏覽器的個人學習進度 (保留裝置設定如公告已讀、假名顯示偏好)
    function cleanupLegacyUserStorage() {
        const legacyProgressKeys = [
            'logic_learn_user_preview',
            'my_favs',
            'logic_learn_favs',
            'english_mistakes',
            'logic_learn_mistakes',
            'logic_learn_checkin_days',
            'logic_learn_checkin_date',
            'logic_learn_english_downloads',
            'logic_learn_course_shelves',
            'logic_learn_chinese_downloads',
            'logic_learn_chinese_shelves',
            'logic_learn_free_notes',
            'logic_learn_sel_lessons'
        ];
        legacyProgressKeys.forEach((k) => {
            try { localStorage.removeItem(k); } catch (e) {}
        });
    }

    applyPwaSupport();
    cleanupLegacyUserStorage();

    // 1. 動態計算當前頁面相對於根目錄的路徑前綴
    function getRootPath() {
        if (CURRENT_SCRIPT_SRC) {
            const cleaned = CURRENT_SCRIPT_SRC.split('?')[0];
            if (cleaned === 'js/components.js' || cleaned === './js/components.js') return './';
            const prefixMatch = cleaned.match(/^((?:\.\.\/)+)js\/components\.js$/);
            if (prefixMatch) return prefixMatch[1];
        }
        const segments = window.location.pathname.split('/').filter(Boolean);
        const isFile = segments.length > 0 && segments[segments.length - 1].includes('.');
        const dirCount = isFile ? segments.length - 1 : segments.length;
        if (dirCount === 0) return './';
        return '../'.repeat(dirCount);
    }

    function isHomePage(root) {
        if (root === './') {
            const segments = window.location.pathname.split('/').filter(Boolean);
            return segments.length === 0 || (segments.length === 1 && segments[0] === 'index.html');
        }
        return false;
    }

    // 2. 注入 Header 與頭像膠囊樣式
    function injectHeaderStyles() {
        if (document.getElementById('logic-header-dynamic-styles')) return;
        const style = document.createElement('style');
        style.id = 'logic-header-dynamic-styles';
        style.textContent = `
            .header-user-pill {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 4px 12px 4px 4px;
                border-radius: 999px;
                background: #f8fafc;
                border: 1.5px solid var(--color-border, #e2e8f0);
                color: var(--color-text, #1e293b);
                text-decoration: none;
                transition: all var(--transition-fast, 160ms ease);
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
                min-height: 38px;
                box-sizing: border-box;
            }
            .header-user-pill:hover {
                background: var(--color-primary-light, #eaf5ff);
                border-color: var(--color-primary, #0b76d1);
                color: var(--color-primary, #0b76d1);
                transform: translateY(-1px);
                box-shadow: 0 4px 10px rgba(11, 118, 209, 0.15);
            }
            .header-user-avatar {
                width: 28px;
                height: 28px;
                border-radius: 50%;
                object-fit: cover;
                background: #e2e8f0;
                flex-shrink: 0;
            }
            .header-user-name {
                font-size: 13.5px;
                font-weight: 750;
                max-width: 120px;
                white-space: nowrap;
                overflow: hidden;
                text-overflow: ellipsis;
                line-height: 1.4;
                padding-bottom: 2px;
            }
            @media (max-width: 700px) {
                .header-user-name { display: none; }
                .header-user-pill { padding: 3px; min-height: 36px; }
                .header-user-avatar { width: 30px; height: 30px; }
            }
        `;
        document.head.appendChild(style);
    }

    // 3. 注入 Header 結構
    function injectHeader() {
        const headerEl = document.querySelector('header.site-header');
        if (!headerEl) return;

        injectHeaderStyles();

        const root = getRootPath();
        const isHome = isHomePage(root);

        const subtitle = headerEl.getAttribute('data-subtitle') || '智慧學習新體驗';
        const backUrl = headerEl.getAttribute('data-back-url') || `${root}index.html`;

        headerEl.innerHTML = `
            <div class="header-container header-grid-layout">
                <div class="header-left-slot">
                    ${!isHome ? `
                        <a href="${backUrl}" class="header-back-button" aria-label="返回上一頁">
                            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" xmlns="http://www.w3.org/2000/svg">
                                <path d="M15 19L8 12L15 5" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
                            </svg>
                            <span class="back-text">返回</span>
                        </a>
                    ` : `
                        <div class="header-actions">
                            <a href="${root}guide/index.html" class="header-action" aria-label="使用指南" title="使用指南">
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="2"/><path d="M12 10V16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7" r="1" fill="currentColor"/></svg>
                            </a>
                            <button type="button" class="header-action" id="announcement-button" aria-label="最新公告" title="查看最新公告">
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 10V14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M6 9.5V14.5L17 19V5L6 9.5Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M17 9H19C20.105 9 21 9.895 21 11V13C21 14.105 20.105 15 19 15H17" stroke="currentColor" stroke-width="2"/></svg>
                            </button>
                        </div>
                    `}
                </div>
                <div class="header-center-slot">
                    <a href="${root}index.html" class="site-brand" aria-label="樂知學首頁">
                        <span class="site-brand-icon" aria-hidden="true">
                            <img src="${root}images/logo.svg" alt="樂知學 Logo" style="width: 38px; height: 38px; object-fit: contain;">
                        </span>
                        <span class="site-brand-text"><strong>樂知學</strong><small>${escapeHtml(subtitle)}</small></span>
                    </a>
                </div>
                <div class="header-right-slot">
                    <div class="header-account" id="header-account">
                        <a href="${root}auth/login.html" class="login-button">登入</a>
                    </div>
                </div>
            </div>
        `;
    }

    // 4. 動態安全載入 Supabase 客戶端
    async function ensureSupabaseClient() {
        if (window.supabaseClient) return window.supabaseClient;
        if (supabaseInitPromise) return supabaseInitPromise;

        supabaseInitPromise = (async () => {
            const root = getRootPath();

            if (!window.supabase) {
                await new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
                    s.onload = resolve;
                    s.onerror = reject;
                    document.head.appendChild(s);
                }).catch(() => null);
            }

            if (!window.supabaseClient && window.supabase) {
                await new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = `${root}js/supabase-config.js`;
                    s.onload = resolve;
                    s.onerror = reject;
                    document.head.appendChild(s);
                }).catch(() => null);
            }

            return window.supabaseClient || null;
        })();

        const client = await supabaseInitPromise;
        if (!client) supabaseInitPromise = null;
        return client;
    }

    // 5. 更新 Header 右側頭像槽位 (不保存至 localStorage)
    function updateHeaderSlot(user, profile) {
        const slot = document.getElementById('header-account');
        if (!slot) return;

        const root = getRootPath();

        if (user) {
            const displayName = profile?.username || user.user_metadata?.username || '學習者';
            const avatarUrl = profile?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`;

            slot.innerHTML = `
                <a href="${root}profile.html" class="header-user-pill" title="個人檔案與設定">
                    <img src="${escapeHtml(avatarUrl)}" class="header-user-avatar" alt="頭像">
                    <span class="header-user-name">${escapeHtml(displayName)}</span>
                </a>
            `;
        } else {
            slot.innerHTML = `<a href="${root}auth/login.html" class="login-button">登入</a>`;
        }
    }

    // 6. 全站統一資料庫與驗證存取引擎 (100% 雲端，無瀏覽器進度快取)
    const LogicAuth = {
        ready: () => authReadyPromise,
        getRootPath: getRootPath,
        getLoginUrl: () => `${getRootPath()}auth/login.html`
    };

    const LogicDB = {
        ensureClient: ensureSupabaseClient,

        getProgress: async function () {
            const auth = await LogicAuth.ready();
            if (!auth.user || !auth.supabase) return null;

            let { data, error } = await auth.supabase
                .from('user_progress')
                .select('*')
                .eq('user_id', auth.user.id)
                .maybeSingle();

            if (error) throw error;

            if (!data) {
                const defaultRow = {
                    user_id: auth.user.id,
                    english_shelves: [{ id: 's_default', name: '預設書架', courses: [] }],
                    chinese_shelves: [{ id: 's_default', name: '預設書架', courses: [] }],
                    english_downloads: [],
                    chinese_downloads: [],
                    my_favs: [],
                    english_mistakes: [],
                    updated_at: new Date().toISOString()
                };
                const { data: inserted, error: insErr } = await auth.supabase
                    .from('user_progress')
                    .insert([defaultRow])
                    .select()
                    .single();
                if (insErr) throw insErr;
                data = inserted;
            }
            return data;
        },

        updateProgress: async function (patch) {
            const auth = await LogicAuth.ready();
            if (!auth.user || !auth.supabase) {
                throw new Error('請先登入帳號');
            }
            const { data, error } = await auth.supabase
                .from('user_progress')
                .upsert({
                    user_id: auth.user.id,
                    ...patch,
                    updated_at: new Date().toISOString()
                }, { onConflict: 'user_id' })
                .select()
                .single();

            if (error) throw error;
            return data;
        },

        getProfile: async function () {
            const auth = await LogicAuth.ready();
            if (!auth.user || !auth.supabase) return null;

            const { data, error } = await auth.supabase
                .from('profiles')
                .select('*')
                .eq('id', auth.user.id)
                .maybeSingle();

            if (error) throw error;
            return data;
        },

        performCheckin: async function () {
            const auth = await LogicAuth.ready();
            if (!auth.user || !auth.supabase) {
                throw new Error('請先登入帳號');
            }
            const { data, error } = await auth.supabase.rpc('perform_daily_checkin');
            if (error) throw error;
            return data;
        }
    };

    const LogicSync = {
        ensureClient: ensureSupabaseClient,
        syncFavs: async (favsArray) => {
            try { await LogicDB.updateProgress({ my_favs: favsArray }); return true; } catch (e) { return false; }
        },
        syncEnglishMistakes: async (mistakesArray) => {
            try { await LogicDB.updateProgress({ english_mistakes: mistakesArray }); return true; } catch (e) { return false; }
        },
        syncEnglishMaterials: async (downloads, shelves) => {
            try { await LogicDB.updateProgress({ english_downloads: downloads, english_shelves: shelves }); return true; } catch (e) { return false; }
        },
        syncChineseMaterials: async (downloads, shelves) => {
            try { await LogicDB.updateProgress({ chinese_downloads: downloads, chinese_shelves: shelves }); return true; } catch (e) { return false; }
        }
    };

    window.LogicAuth = LogicAuth;
    window.LogicDB = LogicDB;
    window.LogicSync = LogicSync;

    // 7. 頁面訪問安全閘道
    function handleRouteProtection(user) {
        const path = window.location.pathname;
        const root = getRootPath();

        const isProfilePage = path.endsWith('profile.html') || path.endsWith('/profile');
        const isLoginPage = path.endsWith('auth/login.html') || path.endsWith('/auth/login');

        if (!user && isProfilePage) {
            window.location.replace(`${root}auth/login.html`);
            return true;
        }
        if (user && isLoginPage) {
            window.location.replace(`${root}profile.html`);
            return true;
        }
        return false;
    }

    // 8. 核心驗證生命週期初始化
    async function initAuthSystem() {
        const supabase = await ensureSupabaseClient();
        if (!supabase) {
            resolvedAuthPayload = { user: null, profile: null, supabase: null };
            resolveAuthReady(resolvedAuthPayload);
            return;
        }

        try {
            const { data: { user } } = await supabase.auth.getUser();

            if (handleRouteProtection(user)) {
                return;
            }

            let profile = null;
            if (user) {
                const { data: prof } = await supabase
                    .from('profiles')
                    .select('id, username, custom_id, avatar_url, school_code, checkin_count, last_checkin_date, role')
                    .eq('id', user.id)
                    .maybeSingle();
                profile = prof || null;
                updateHeaderSlot(user, profile);
            } else {
                updateHeaderSlot(null, null);
            }

            resolvedAuthPayload = { user: user || null, profile, supabase };
            resolveAuthReady(resolvedAuthPayload);

            window.dispatchEvent(new CustomEvent('logic-auth-ready', {
                detail: resolvedAuthPayload
            }));

            supabase.auth.onAuthStateChange(async (event, session) => {
                const currentUser = session ? session.user : null;
                if (event === 'SIGNED_IN' && currentUser) {
                    const { data: prof } = await supabase
                        .from('profiles')
                        .select('id, username, custom_id, avatar_url, school_code, checkin_count, last_checkin_date, role')
                        .eq('id', currentUser.id)
                        .maybeSingle();
                    updateHeaderSlot(currentUser, prof);
                    resolvedAuthPayload = { user: currentUser, profile: prof || null, supabase };
                    window.dispatchEvent(new CustomEvent('logic-auth-changed', { detail: resolvedAuthPayload }));
                } else if (event === 'SIGNED_OUT') {
                    cleanupLegacyUserStorage();
                    updateHeaderSlot(null, null);
                    resolvedAuthPayload = { user: null, profile: null, supabase };
                    handleRouteProtection(null);
                    window.dispatchEvent(new CustomEvent('logic-auth-changed', { detail: resolvedAuthPayload }));
                }
            });
        } catch (e) {
            console.warn("驗證系統運行受限：", e);
            resolvedAuthPayload = { user: null, profile: null, supabase };
            resolveAuthReady(resolvedAuthPayload);
        }
    }

    function escapeHtml(s) {
        return (s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    document.addEventListener('DOMContentLoaded', () => {
        injectHeader();
        setupSmartLoaderWatcher();
        initAuthSystem();
    });
})();