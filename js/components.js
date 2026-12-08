/**
 * 樂知學 - 全站通用元件、PWA 支援與身分驗證整合核心 (js/components.js)
 * 核心功能：
 * 1. 全站自動注入 PWA Standalone 標籤與註冊 /sw.js
 * 2. 頂部 3 欄 Header 自動注入與登入狀態即時切換 (文字下沉字母防截斷)
 * 3. 雲端資料 (user_progress / profiles) 雙向無損合併 (相容 UUID 陣列與物件格式)
 * 4. 封裝全域資料庫同步引擎 window.LogicSync
 */

(function () {
    const STORAGE_KEY_USER_PREVIEW = 'logic_learn_user_preview';
    const CURRENT_SCRIPT_SRC = document.currentScript ? document.currentScript.getAttribute('src') || '' : '';
    let supabaseInitPromise = null;

    // 0. 自動注入 PWA Standalone 中繼標籤與註冊 Service Worker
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

    applyPwaSupport();

    // 1. 動態計算當前頁面相對於根目錄的路徑前綴 (相容 Cloudflare Pages 無副檔名路由)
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

    // 2. 注入 Header 與頭像膠囊的專屬 CSS (修復字尾切斷問題)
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

        let initialAccountHtml = `<a href="${root}auth/login.html" class="login-button">登入</a>`;
        try {
            const cachedUser = JSON.parse(localStorage.getItem(STORAGE_KEY_USER_PREVIEW) || 'null');
            if (cachedUser && cachedUser.avatar_url) {
                initialAccountHtml = `
                    <a href="${root}profile.html" class="header-user-pill" title="個人檔案與設定">
                        <img src="${cachedUser.avatar_url}" class="header-user-avatar" alt="頭像">
                        <span class="header-user-name">${escapeHtml(cachedUser.username || '學習者')}</span>
                    </a>
                `;
            }
        } catch (e) {}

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
                        ${initialAccountHtml}
                    </div>
                </div>
            </div>
        `;
    }

    // 4. 動態安全載入 Supabase 客戶端 (附共享 Promise 鎖避免重複載入)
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

    // 5. 更新 Header 右側頭像槽位
    function updateHeaderSlot(user, profile) {
        const slot = document.getElementById('header-account');
        if (!slot) return;

        const root = getRootPath();

        if (user) {
            const displayName = profile?.username || user.user_metadata?.username || '學習者';
            const avatarUrl = profile?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`;

            localStorage.setItem(STORAGE_KEY_USER_PREVIEW, JSON.stringify({
                id: user.id,
                username: displayName,
                avatar_url: avatarUrl
            }));

            slot.innerHTML = `
                <a href="${root}profile.html" class="header-user-pill" title="個人檔案與設定">
                    <img src="${avatarUrl}" class="header-user-avatar" alt="頭像">
                    <span class="header-user-name">${escapeHtml(displayName)}</span>
                </a>
            `;
        } else {
            localStorage.removeItem(STORAGE_KEY_USER_PREVIEW);
            slot.innerHTML = `<a href="${root}auth/login.html" class="login-button">登入</a>`;
        }
    }

    // 輔助函式：取得課程識別鍵 (同時相容 UUID 字串、含 id 物件及舊版 {source, lesson} 物件)
    function getCourseMergeKey(item) {
        if (!item) return null;
        if (typeof item === 'string') return `id:${item}`;
        if (typeof item === 'object') {
            if (item.id || item.lesson_id) return `id:${item.id || item.lesson_id}`;
            if (item.source !== undefined && item.lesson !== undefined) {
                return `sl:${item.source}|${item.lesson}`;
            }
        }
        return null;
    }

    // 輔助函式：無損合併課程清單
    function mergeCourseLists(cloudList, localList) {
        const merged = [];
        const seen = new Set();

        const appendItems = (list) => {
            if (!Array.isArray(list)) return;
            list.forEach(item => {
                const key = getCourseMergeKey(item);
                if (key && !seen.has(key)) {
                    seen.add(key);
                    merged.push(item);
                }
            });
        };

        appendItems(cloudList);
        appendItems(localList);
        return merged;
    }

    // 輔助函式：無損合併書架清單
    function mergeShelves(cloudShelves, localShelves) {
        const baseShelves = Array.isArray(cloudShelves) ? cloudShelves.map(s => ({
            ...s,
            courses: Array.isArray(s.courses) ? [...s.courses] : []
        })) : [];

        if (!Array.isArray(localShelves) || localShelves.length === 0) {
            return baseShelves;
        }

        localShelves.forEach(ls => {
            if (!ls || !ls.id) return;
            const existing = baseShelves.find(s => s.id === ls.id);
            if (existing) {
                existing.courses = mergeCourseLists(existing.courses, ls.courses);
            } else {
                baseShelves.push({
                    ...ls,
                    courses: Array.isArray(ls.courses) ? [...ls.courses] : []
                });
            }
        });
        return baseShelves;
    }

    function clearUserProgressCache() {
        const keys = [
            STORAGE_KEY_USER_PREVIEW,
            'my_favs',
            'english_mistakes',
            'logic_learn_checkin_days',
            'logic_learn_checkin_date',
            'logic_learn_english_downloads',
            'logic_learn_course_shelves',
            'logic_learn_chinese_downloads',
            'logic_learn_chinese_shelves'
        ];
        keys.forEach(k => localStorage.removeItem(k));
    }

    // 6. 核心架構：雙向無損合併
    async function syncCloudData(supabase, user) {
        if (!supabase || !user) return;
        try {
            let [
                { data, error },
                { data: profile, error: profileError }
            ] = await Promise.all([
                supabase
                    .from('user_progress')
                    .select('*')
                    .eq('user_id', user.id)
                    .maybeSingle(),
                supabase
                    .from('profiles')
                    .select('checkin_count, last_checkin_date')
                    .eq('id', user.id)
                    .maybeSingle()
            ]);

            if (error) throw error;
            if (profileError) throw profileError;

            if (!data) {
                const initialRow = {
                    user_id: user.id,
                    updated_at: new Date().toISOString()
                };
                const { error: insertError } = await supabase.from('user_progress').insert([initialRow]);
                if (insertError) throw insertError;
                data = initialRow;
            }

            let needsCloudUpdate = false;
            const updatePayload = {
                updated_at: new Date().toISOString()
            };

            const localFavs = JSON.parse(localStorage.getItem('my_favs') || '[]');
            const cloudFavs = Array.isArray(data.my_favs) ? data.my_favs : [];
            const mergedFavs = Array.from(new Set([...cloudFavs, ...localFavs]));
            localStorage.setItem('my_favs', JSON.stringify(mergedFavs));
            if (JSON.stringify(mergedFavs) !== JSON.stringify(cloudFavs)) {
                updatePayload.my_favs = mergedFavs;
                needsCloudUpdate = true;
            }

            const localMistakes = JSON.parse(localStorage.getItem('english_mistakes') || '[]');
            let cloudMistakes = [];
            if (Array.isArray(data.english_mistakes)) {
                cloudMistakes = data.english_mistakes;
            } else if (typeof data.english_mistakes === 'object' && data.english_mistakes !== null) {
                cloudMistakes = Object.values(data.english_mistakes);
            }
            const mergedMistakes = Array.from(new Set([...cloudMistakes, ...localMistakes]));
            localStorage.setItem('english_mistakes', JSON.stringify(mergedMistakes));
            if (JSON.stringify(mergedMistakes) !== JSON.stringify(cloudMistakes)) {
                updatePayload.english_mistakes = mergedMistakes;
                needsCloudUpdate = true;
            }

            const localCheckinDays = parseInt(localStorage.getItem('logic_learn_checkin_days') || '0', 10);
            const localCheckinDate = localStorage.getItem('logic_learn_checkin_date') || null;
            const cloudCheckinDays = profile?.checkin_count || 0;
            const cloudCheckinDate = profile?.last_checkin_date || null;

            const finalDays = Math.max(localCheckinDays, cloudCheckinDays);
            let finalDate = cloudCheckinDate;
            if (localCheckinDate && (!cloudCheckinDate || localCheckinDate > cloudCheckinDate)) {
                finalDate = localCheckinDate;
            }
            localStorage.setItem('logic_learn_checkin_days', String(finalDays));
            if (finalDate) {
                localStorage.setItem('logic_learn_checkin_date', finalDate);
            }
            if (finalDays !== cloudCheckinDays || finalDate !== cloudCheckinDate) {
                const { error: checkinError } = await supabase
                    .from('profiles')
                    .update({
                        checkin_count: finalDays,
                        last_checkin_date: finalDate
                    })
                    .eq('id', user.id);
                if (checkinError) throw checkinError;
            }

            const localDownloads = JSON.parse(localStorage.getItem('logic_learn_english_downloads') || '[]');
            const cloudDownloads = Array.isArray(data.english_downloads) ? data.english_downloads : [];
            const mergedDownloads = mergeCourseLists(cloudDownloads, localDownloads);
            localStorage.setItem('logic_learn_english_downloads', JSON.stringify(mergedDownloads));
            if (JSON.stringify(mergedDownloads) !== JSON.stringify(cloudDownloads)) {
                updatePayload.english_downloads = mergedDownloads;
                needsCloudUpdate = true;
            }

            const localShelves = JSON.parse(localStorage.getItem('logic_learn_course_shelves') || '[]');
            const cloudShelves = Array.isArray(data.english_shelves) && data.english_shelves.length > 0
                ? data.english_shelves
                : [{ id: 's_default', name: '預設書架', courses: [] }];
            const mergedShelves = mergeShelves(cloudShelves, localShelves);
            localStorage.setItem('logic_learn_course_shelves', JSON.stringify(mergedShelves));
            if (JSON.stringify(mergedShelves) !== JSON.stringify(data.english_shelves || [])) {
                updatePayload.english_shelves = mergedShelves;
                needsCloudUpdate = true;
            }

            const localChDL = JSON.parse(localStorage.getItem('logic_learn_chinese_downloads') || '[]');
            const cloudChDL = Array.isArray(data.chinese_downloads) ? data.chinese_downloads : [];
            const mergedChDL = mergeCourseLists(cloudChDL, localChDL);
            localStorage.setItem('logic_learn_chinese_downloads', JSON.stringify(mergedChDL));
            if (JSON.stringify(mergedChDL) !== JSON.stringify(cloudChDL)) {
                updatePayload.chinese_downloads = mergedChDL;
                needsCloudUpdate = true;
            }

            const localChShelves = JSON.parse(localStorage.getItem('logic_learn_chinese_shelves') || '[]');
            const cloudChShelves = Array.isArray(data.chinese_shelves) && data.chinese_shelves.length > 0
                ? data.chinese_shelves
                : [{ id: 's_default', name: '預設書架', courses: [] }];
            const mergedChShelves = mergeShelves(cloudChShelves, localChShelves);
            localStorage.setItem('logic_learn_chinese_shelves', JSON.stringify(mergedChShelves));
            if (JSON.stringify(mergedChShelves) !== JSON.stringify(data.chinese_shelves || [])) {
                updatePayload.chinese_shelves = mergedChShelves;
                needsCloudUpdate = true;
            }

            if (needsCloudUpdate) {
                const { error: progressError } = await supabase
                    .from('user_progress')
                    .upsert({ user_id: user.id, ...updatePayload }, { onConflict: 'user_id' });
                if (progressError) throw progressError;
            }

            window.dispatchEvent(new CustomEvent('logic-cloud-synced', {
                detail: { userId: user.id }
            }));
        } catch (e) {
            console.warn("進度同步失敗，保持本機紀錄：", e);
        }
    }

    // 7. 封裝全域資料庫同步引擎 (供全站所有頁面直接呼叫)
    const LogicSync = {
        ensureClient: ensureSupabaseClient,

        syncFavs: async function (favsArray) {
            localStorage.setItem('my_favs', JSON.stringify(favsArray));
            const supabase = await ensureSupabaseClient();
            if (!supabase) return false;
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { error } = await supabase.from('user_progress').upsert({
                        user_id: user.id,
                        my_favs: favsArray,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'user_id' });
                    if (error) throw error;
                    return true;
                }
            } catch (e) {
                console.error("同步最愛單字失敗:", e);
            }
            return false;
        },

        syncEnglishMistakes: async function (mistakesArray) {
            localStorage.setItem('english_mistakes', JSON.stringify(mistakesArray));
            const supabase = await ensureSupabaseClient();
            if (!supabase) return false;
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { error } = await supabase.from('user_progress').upsert({
                        user_id: user.id,
                        english_mistakes: mistakesArray,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'user_id' });
                    if (error) throw error;
                    return true;
                }
            } catch (e) {
                console.error("同步英文錯題失敗:", e);
            }
            return false;
        },

        syncCheckin: async function (daysCount, dateStr) {
            localStorage.setItem('logic_learn_checkin_days', String(daysCount));
            localStorage.setItem('logic_learn_checkin_date', dateStr);
            const supabase = await ensureSupabaseClient();
            if (!supabase) return false;
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { error } = await supabase
                        .from('profiles')
                        .update({
                            checkin_count: daysCount,
                            last_checkin_date: dateStr
                        })
                        .eq('id', user.id);
                    if (error) throw error;
                    return true;
                }
            } catch (e) {
                console.error("同步簽到紀錄失敗:", e);
            }
            return false;
        },

        syncEnglishMaterials: async function (downloads, shelves) {
            localStorage.setItem('logic_learn_english_downloads', JSON.stringify(downloads));
            localStorage.setItem('logic_learn_course_shelves', JSON.stringify(shelves));
            const supabase = await ensureSupabaseClient();
            if (!supabase) return false;
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { error } = await supabase.from('user_progress').upsert({
                        user_id: user.id,
                        english_downloads: downloads,
                        english_shelves: shelves,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'user_id' });
                    if (error) throw error;
                    return true;
                }
            } catch (e) {
                console.error("同步英文教材書架失敗:", e);
            }
            return false;
        },

        syncChineseMaterials: async function (downloads, shelves) {
            localStorage.setItem('logic_learn_chinese_downloads', JSON.stringify(downloads));
            localStorage.setItem('logic_learn_chinese_shelves', JSON.stringify(shelves));
            const supabase = await ensureSupabaseClient();
            if (!supabase) return false;
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { error } = await supabase.from('user_progress').upsert({
                        user_id: user.id,
                        chinese_downloads: downloads,
                        chinese_shelves: shelves,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'user_id' });
                    if (error) throw error;
                    return true;
                }
            } catch (e) {
                console.error("同步國文教材書架失敗:", e);
            }
            return false;
        }
    };

    window.LogicSync = LogicSync;

    // 8. 頁面訪問安全閘道
    function handleRouteProtection(user) {
        const path = window.location.pathname;
        const root = getRootPath();

        const isProfilePage = path.endsWith('profile.html') || path.endsWith('/profile');
        const isLoginPage = path.endsWith('auth/login.html') || path.endsWith('/auth/login');

        if (!user && isProfilePage) {
            window.location.replace(`${root}auth/login.html`);
        } else if (user && isLoginPage) {
            window.location.replace(`${root}profile.html`);
        }
    }

    // 9. 核心驗證生命週期初始化
    async function initAuthSystem() {
        const supabase = await ensureSupabaseClient();
        if (!supabase) return;

        try {
            const { data: { user } } = await supabase.auth.getUser();

            handleRouteProtection(user);

            if (user) {
                const { data: profile } = await supabase
                    .from('profiles')
                    .select('username, avatar_url')
                    .eq('id', user.id)
                    .maybeSingle();

                updateHeaderSlot(user, profile);
                await syncCloudData(supabase, user);
            } else {
                updateHeaderSlot(null, null);
            }

            supabase.auth.onAuthStateChange(async (event, session) => {
                const currentUser = session ? session.user : null;
                if (event === 'SIGNED_IN' && currentUser) {
                    const { data: prof } = await supabase
                        .from('profiles')
                        .select('username, avatar_url')
                        .eq('id', currentUser.id)
                        .maybeSingle();

                    updateHeaderSlot(currentUser, prof);
                    await syncCloudData(supabase, currentUser);
                } else if (event === 'SIGNED_OUT') {
                    clearUserProgressCache();
                    updateHeaderSlot(null, null);
                    handleRouteProtection(null);
                }
            });

        } catch (e) {
            console.warn("驗證系統運行受限：", e);
        }
    }

    function escapeHtml(s) {
        return (s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    document.addEventListener('DOMContentLoaded', () => {
        injectHeader();
        initAuthSystem();
    });
})();