/**
 * 樂知學 - 全域身分驗證與資料同步核心模組 (js/auth-helper.js)
 * 負責：登入狀態即時監聽、Header 智慧頭像動態切換、頁面保護機制、雲端進度同步
 */

(function () {
    // 注入符合樂知學標準的 Header 登入徽章樣式 (無 Emoji、極致現代感)
    function injectAuthStyles() {
        if (document.getElementById('logic-auth-helper-styles')) return;
        const style = document.createElement('style');
        style.id = 'logic-auth-helper-styles';
        style.textContent = `
            .header-user-pill {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 4px 12px 4px 5px;
                border-radius: 999px;
                background: #f8fafc;
                border: 1.5px solid var(--color-border, #e2e8f0);
                color: var(--color-text, #1e293b);
                text-decoration: none;
                transition: all var(--transition-fast, 160ms ease);
                box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
            }
            .header-user-pill:hover {
                background: var(--color-primary-light, #eaf5ff);
                border-color: var(--color-primary, #0b76d1);
                color: var(--color-primary, #0b76d1);
                transform: translateY(-1px);
                box-shadow: 0 3px 8px rgba(11, 118, 209, 0.15);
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
                line-height: 1;
            }
            @media (max-width: 700px) {
                .header-user-name { display: none; }
                .header-user-pill { padding: 3px; }
                .header-user-avatar { width: 30px; height: 30px; }
            }
        `;
        document.head.appendChild(style);
    }

    // 計算當前頁面與專案根目錄的相對層級
    function getRootPrefix() {
        const path = window.location.pathname;
        const depth = path.split('/').filter(Boolean).length;
        if (depth >= 3) return '../../';
        if (depth >= 2) return '../';
        return './';
    }

    const AuthHelper = {
        root: getRootPrefix(),

        // 僅限登入會員存取的受保護頁面
        protectedPages: ['profile.html', 'tools/notebook.html'],

        // 訪客專屬頁面 (若已登入則自動導出)
        guestOnlyPages: ['auth/login.html'],

        isProtectedPage: function () {
            const currentPath = window.location.pathname;
            return this.protectedPages.some(page => currentPath.endsWith(page));
        },

        isGuestOnlyPage: function () {
            const currentPath = window.location.pathname;
            return this.guestOnlyPages.some(page => currentPath.endsWith(page));
        },

        // 更新頂部 Header 登入狀態 (由 components.js 預留的 #header-account 承接)
        updateHeaderUI: function (user, profile) {
            const slot = document.getElementById('header-account');
            if (!slot) return;

            if (user) {
                const displayName = profile?.username || user.user_metadata?.username || '學習者';
                const avatarUrl = profile?.avatar_url || `https://api.dicebear.com/7.x/bottts/svg?seed=${user.id}`;
                const profileUrl = `${this.root}profile.html`;

                slot.innerHTML = `
                    <a href="${profileUrl}" class="header-user-pill" title="前往個人檔案與設定">
                        <img src="${avatarUrl}" class="header-user-avatar" alt="頭像">
                        <span class="header-user-name">${displayName}</span>
                    </a>
                `;
            } else {
                const loginUrl = `${this.root}auth/login.html`;
                slot.innerHTML = `<a href="${loginUrl}" class="login-button">登入</a>`;
            }
        },

        // 同步雲端學習資料到本機 LocalStorage
        syncCloudProgress: async function (user) {
            if (!user || !window.supabaseClient) return;

            try {
                const [
                    { data, error },
                    { data: profile, error: profileError }
                ] = await Promise.all([
                    window.supabaseClient
                        .from('user_progress')
                        .select('*')
                        .eq('user_id', user.id)
                        .maybeSingle(),
                    window.supabaseClient
                        .from('profiles')
                        .select('checkin_count, last_checkin_date')
                        .eq('id', user.id)
                        .maybeSingle()
                ]);

                if (error) throw error;
                if (profileError) throw profileError;

                if (data) {
                    // 同步英文教材與書架
                    if (Array.isArray(data.english_downloads)) {
                        localStorage.setItem('logic_learn_english_downloads', JSON.stringify(data.english_downloads));
                    }
                    if (Array.isArray(data.english_shelves)) {
                        localStorage.setItem('logic_learn_course_shelves', JSON.stringify(data.english_shelves));
                    }

                    // 同步國文教材與書架
                    if (Array.isArray(data.chinese_downloads)) {
                        localStorage.setItem('logic_learn_chinese_downloads', JSON.stringify(data.chinese_downloads));
                    }
                    if (Array.isArray(data.chinese_shelves)) {
                        localStorage.setItem('logic_learn_chinese_shelves', JSON.stringify(data.chinese_shelves));
                    }

                    // 同步最愛單字與錯題記錄
                    if (Array.isArray(data.my_favs)) {
                        localStorage.setItem('my_favs', JSON.stringify(data.my_favs));
                    }
                    if (data.english_mistakes) {
                        localStorage.setItem('english_mistakes', JSON.stringify(data.english_mistakes));
                    }

                }

                // 簽到資料屬於 profiles，不依賴 user_progress 是否已有資料列
                if (profile?.checkin_count !== undefined) {
                    localStorage.setItem('logic_learn_checkin_days', String(profile.checkin_count));
                }
                if (profile?.last_checkin_date) {
                    localStorage.setItem('logic_learn_checkin_date', profile.last_checkin_date);
                }
            } catch (err) {
                console.warn("同步雲端進度失敗，使用本機暫存：", err);
            }
        },

        // 初始化驗證生命週期
        init: async function () {
            injectAuthStyles();

            if (!window.supabaseClient) {
                this.updateHeaderUI(null, null);
                return;
            }

            try {
                const { data: { user } } = await window.supabaseClient.auth.getUser();

                if (user) {
                    // 1. 若已登入且在登入頁，直接導向個人檔案
                    if (this.isGuestOnlyPage()) {
                        window.location.replace(`${this.root}profile.html`);
                        return;
                    }

                    // 2. 獲取使用者公開設定檔
                    const { data: profile } = await window.supabaseClient
                        .from('profiles')
                        .select('username, avatar_url, custom_id')
                        .eq('id', user.id)
                        .maybeSingle();

                    this.updateHeaderUI(user, profile);

                    // 3. 背景自動同步進度
                    this.syncCloudProgress(user);

                } else {
                    // 1. 未登入且嘗試存取受保護頁面，平滑導向登入頁
                    if (this.isProtectedPage()) {
                        window.location.replace(`${this.root}auth/login.html`);
                        return;
                    }

                    this.updateHeaderUI(null, null);
                }
            } catch (e) {
                console.error("驗證模組初始化異常：", e);
                this.updateHeaderUI(null, null);
            }
        }
    };

    // 監聽 Supabase Auth 全域狀態變更
    if (window.supabaseClient) {
        window.supabaseClient.auth.onAuthStateChange(async (event, session) => {
            const user = session ? session.user : null;
            if (event === 'SIGNED_IN' && user) {
                const { data: profile } = await window.supabaseClient
                    .from('profiles')
                    .select('username, avatar_url')
                    .eq('id', user.id)
                    .maybeSingle();

                AuthHelper.updateHeaderUI(user, profile);
                await AuthHelper.syncCloudProgress(user);

            } else if (event === 'SIGNED_OUT') {
                AuthHelper.updateHeaderUI(null, null);
                if (AuthHelper.isProtectedPage()) {
                    window.location.replace(`${AuthHelper.root}auth/login.html`);
                }
            }
        });
    }

    // 掛載全域並啟動
    window.AuthHelper = AuthHelper;
    document.addEventListener('DOMContentLoaded', () => AuthHelper.init());
})();