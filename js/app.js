/**
 * 樂知學｜第二代學習平台 - 全站共用互動邏輯 (js/app.js)
 * 負責：純雲端伺服器端每日簽到、公告觸發、全域互動視窗 (LogicModal)
 */

(function () {
    // =========================================================
    // 0. 全域自訂互動視窗 (LogicModal) 自動注入模組
    // =========================================================
    const LogicModal = {
        initIfNeeded: function () {
            if (document.getElementById('logic-modal-overlay')) return;

            const style = document.createElement('style');
            style.id = 'logic-modal-styles';
            style.textContent = `
                .logic-modal-overlay {
                    position: fixed; inset: 0; background: rgba(15, 23, 42, 0.45);
                    backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
                    z-index: 9999; display: none; align-items: center; justify-content: center;
                    padding: 20px; opacity: 0; transition: opacity 0.25s ease;
                }
                .logic-modal-overlay.show { display: flex; opacity: 1; }

                .logic-modal-card {
                    width: 100%; max-width: 380px;
                    background: linear-gradient(145deg, #ffffff 0%, #f0f7ff 100%);
                    border: 1px solid var(--color-border, #e2e8f0);
                    border-radius: var(--radius-large, 18px);
                    padding: 32px 28px;
                    box-shadow: var(--shadow-large, 0 12px 32px rgba(28, 45, 64, 0.1));
                    position: relative; overflow: hidden;
                    transform: scale(0.95) translateY(10px);
                    transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1);
                }
                .logic-modal-overlay.show .logic-modal-card { transform: scale(1) translateY(0); }

                .logic-modal-card::before {
                    content: ""; position: absolute; top: -50px; right: -50px;
                    width: 150px; height: 150px; border-radius: 50%;
                    background: rgba(11, 118, 209, 0.05); pointer-events: none;
                }
                .logic-modal-card::after {
                    content: ""; position: absolute; bottom: -60px; left: -60px;
                    width: 160px; height: 160px; border-radius: 50%;
                    background: rgba(11, 118, 209, 0.04); pointer-events: none;
                }

                .logic-modal-content { position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; text-align: center; }
                .logic-modal-icon {
                    width: 52px; height: 52px; border-radius: 16px;
                    background: var(--color-primary-light, #eaf5ff); color: var(--color-primary, #0b76d1);
                    display: flex; align-items: center; justify-content: center;
                    margin-bottom: 16px; transform: rotate(-5deg);
                }
                .logic-modal-icon svg { width: 26px !important; height: 26px !important; stroke-width: 2.2px; stroke: currentColor; fill: none; flex-shrink: 0; }
                .logic-modal-title { font-size: 19px; font-weight: 800; color: var(--color-text, #263238); margin: 0 0 8px; letter-spacing: -0.01em; }
                .logic-modal-desc { font-size: 14px; color: var(--color-text-secondary, #60717d); margin: 0 0 24px; line-height: 1.6; }

                .logic-modal-input-wrap { width: 100%; margin-bottom: 24px; }
                .logic-modal-input {
                    width: 100%; padding: 12px 16px; border-radius: 10px;
                    border: 1.5px solid var(--color-border, #e2e8f0); font-size: 15px; font-weight: 600;
                    color: var(--color-text, #263238); background: #f8fafc; outline: none;
                    transition: var(--transition-fast, 160ms); box-sizing: border-box; text-align: center;
                }
                .logic-modal-input:focus { border-color: var(--color-primary, #0b76d1); background: #fff; box-shadow: 0 0 0 3px rgba(11, 118, 209, 0.12); }

                .logic-modal-actions { display: flex; gap: 10px; width: 100%; }
                .btn-logic-cancel {
                    flex: 1; padding: 11px; border-radius: 10px; border: none;
                    background: #f1f5f9; color: var(--color-text-secondary, #60717d); font-size: 14px;
                    font-weight: 750; cursor: pointer; transition: var(--transition-fast, 160ms);
                }
                .btn-logic-cancel:hover { background: #e2e8f0; color: var(--color-text, #263238); }
                .btn-logic-confirm {
                    flex: 1; padding: 11px; border-radius: 10px; border: none;
                    background: var(--color-primary, #0b76d1); color: #fff; font-size: 14px;
                    font-weight: 750; cursor: pointer; transition: var(--transition-fast, 160ms);
                    box-shadow: 0 4px 12px rgba(11, 118, 209, 0.2);
                }
                .btn-logic-confirm:hover { background: var(--color-primary-dark, #075da8); transform: translateY(-1px); }
                .btn-logic-confirm.danger { background: #ef4444; box-shadow: 0 4px 12px rgba(239, 68, 68, 0.25); }
                .btn-logic-confirm.danger:hover { background: #dc2626; }
            `;
            document.head.appendChild(style);

            const overlay = document.createElement('div');
            overlay.id = 'logic-modal-overlay';
            overlay.className = 'logic-modal-overlay';
            overlay.innerHTML = `
                <div class="logic-modal-card">
                    <div class="logic-modal-content">
                        <div class="logic-modal-icon" id="logic-modal-icon"></div>
                        <h3 class="logic-modal-title" id="logic-modal-title">提示</h3>
                        <p class="logic-modal-desc" id="logic-modal-desc"></p>
                        <div class="logic-modal-input-wrap" id="logic-modal-input-wrap" style="display:none;">
                            <input type="text" id="logic-modal-input" class="logic-modal-input" autocomplete="off" spellcheck="false">
                        </div>
                        <div class="logic-modal-actions">
                            <button class="btn-logic-cancel" id="logic-modal-cancel">取消</button>
                            <button class="btn-logic-confirm" id="logic-modal-confirm">確定</button>
                        </div>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);
        },

        show: function (options) {
            this.initIfNeeded();

            const overlay = document.getElementById('logic-modal-overlay');
            const title = document.getElementById('logic-modal-title');
            const desc = document.getElementById('logic-modal-desc');
            const icon = document.getElementById('logic-modal-icon');
            const inputWrap = document.getElementById('logic-modal-input-wrap');
            const input = document.getElementById('logic-modal-input');
            const cancelBtn = document.getElementById('logic-modal-cancel');
            const confirmBtn = document.getElementById('logic-modal-confirm');

            title.textContent = options.title || '提示';
            desc.innerHTML = options.desc || '';

            if (options.type === 'danger') {
                icon.style.background = '#fef2f2';
                icon.style.color = '#dc2626';
                icon.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" stroke-linecap="round" stroke-linejoin="round"/></svg>';
                confirmBtn.className = 'btn-logic-confirm danger';
            } else if (options.type === 'success') {
                icon.style.background = '#eaf8f0';
                icon.style.color = '#166534';
                icon.innerHTML = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"></polyline></svg>';
                confirmBtn.className = 'btn-logic-confirm';
            } else if (options.type === 'prompt') {
                icon.style.background = 'var(--color-primary-light, #eaf5ff)';
                icon.style.color = 'var(--color-primary, #0b76d1)';
                icon.innerHTML = '<svg viewBox="0 0 24 24"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>';
                confirmBtn.className = 'btn-logic-confirm';
            } else {
                icon.style.background = 'var(--color-primary-light, #eaf5ff)';
                icon.style.color = 'var(--color-primary, #0b76d1)';
                icon.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>';
                confirmBtn.className = 'btn-logic-confirm';
            }

            if (options.type === 'prompt') {
                inputWrap.style.display = 'block';
                input.value = options.defaultVal || '';
                setTimeout(() => input.focus(), 100);
            } else {
                inputWrap.style.display = 'none';
            }

            cancelBtn.style.display = (options.showCancel === false) ? 'none' : 'block';
            confirmBtn.textContent = options.confirmText || '確定';
            cancelBtn.textContent = options.cancelText || '取消';

            const cleanup = () => {
                overlay.classList.remove('show');
                setTimeout(() => { overlay.style.display = 'none'; }, 250);
                confirmBtn.onclick = null;
                cancelBtn.onclick = null;
            };

            cancelBtn.onclick = () => {
                cleanup();
                if (options.onCancel) options.onCancel();
            };

            confirmBtn.onclick = () => {
                cleanup();
                if (options.onConfirm) {
                    options.onConfirm(options.type === 'prompt' ? input.value : null);
                }
            };

            overlay.style.display = 'flex';
            void overlay.offsetWidth;
            overlay.classList.add('show');
        }
    };

    window.LogicModal = LogicModal;

    function getTaiwanTodayStr() {
        try {
            return new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Taipei',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(new Date());
        } catch (e) {
            const now = new Date();
            const y = now.getFullYear();
            const m = String(now.getMonth() + 1).padStart(2, '0');
            const d = String(now.getDate()).padStart(2, '0');
            return `${y}-${m}-${d}`;
        }
    }

    document.addEventListener('DOMContentLoaded', () => {
        initCheckinSystem();
        initAnnouncementTrigger();
    });

    /* 1. 每日簽到系統 (100% 純雲端資料庫讀取 + RPC 原子更新) */
    async function initCheckinSystem() {
        const totalDaysEl = document.getElementById('checkin-total-days');
        const messageEl = document.getElementById('checkin-message');
        const checkinBtn = document.getElementById('checkin-button');

        if (!totalDaysEl || !checkinBtn) return;

        let isProcessing = false;

        const renderGuestView = () => {
            totalDaysEl.textContent = '0';
            checkinBtn.disabled = false;
            checkinBtn.textContent = '登入以簽到';
            checkinBtn.style.background = '';
            checkinBtn.style.color = '';
            checkinBtn.style.boxShadow = '';
            if (messageEl) {
                messageEl.textContent = '登入帳號即可儲存每日簽到紀錄。';
                messageEl.style.color = '';
            }
            checkinBtn.onclick = () => {
                const loginUrl = window.LogicAuth ? window.LogicAuth.getLoginUrl() : 'auth/login.html';
                window.location.href = loginUrl;
            };
        };

        const renderUserView = (profile) => {
            const todayStr = getTaiwanTodayStr();
            const totalDays = profile?.checkin_count || 0;
            const lastDate = profile?.last_checkin_date || '';
            const hasCheckedInToday = (lastDate === todayStr);

            totalDaysEl.textContent = totalDays;

            if (hasCheckedInToday) {
                checkinBtn.disabled = true;
                checkinBtn.textContent = '今日已簽到';
                checkinBtn.style.background = '#e2e8f0';
                checkinBtn.style.color = '#60717d';
                checkinBtn.style.boxShadow = 'none';
                if (messageEl) {
                    messageEl.textContent = `今日已完成簽到，累積學習 ${totalDays} 天。`;
                    messageEl.style.color = 'var(--color-success)';
                }
                checkinBtn.onclick = null;
            } else {
                checkinBtn.disabled = false;
                checkinBtn.textContent = '簽到';
                checkinBtn.style.background = '';
                checkinBtn.style.color = '';
                checkinBtn.style.boxShadow = '';
                if (messageEl) {
                    messageEl.textContent = '今天也一起學習吧。';
                    messageEl.style.color = '';
                }
                checkinBtn.onclick = async () => {
                    if (isProcessing || !window.LogicDB) return;
                    isProcessing = true;
                    checkinBtn.disabled = true;
                    checkinBtn.textContent = '簽到中...';

                    try {
                        const result = await window.LogicDB.performCheckin();
                        renderUserView({
                            checkin_count: result.checkin_count,
                            last_checkin_date: result.last_checkin_date
                        });

                        if (result.already_checked_in) {
                            LogicModal.show({
                                type: 'info',
                                title: '今日已簽到',
                                desc: `您今天已經完成簽到囉！目前累積學習 <strong>${result.checkin_count}</strong> 天。`,
                                showCancel: false,
                                confirmText: '我知道了'
                            });
                        } else {
                            LogicModal.show({
                                type: 'success',
                                title: '簽到成功',
                                desc: `您已累積學習 <strong>${result.checkin_count}</strong> 天，紀錄已安全同步至資料庫。`,
                                showCancel: false,
                                confirmText: '繼續學習'
                            });
                        }
                    } catch (err) {
                        console.error("簽到失敗:", err);
                        checkinBtn.disabled = false;
                        checkinBtn.textContent = '簽到';
                        LogicModal.show({
                            type: 'danger',
                            title: '簽到失敗',
                            desc: err.message || '伺服器連線異常，請稍後再試。',
                            showCancel: false,
                            confirmText: '我知道了'
                        });
                    } finally {
                        isProcessing = false;
                    }
                };
            }
        };

        // 載入初期顯示等待狀態，避免誤閃
        totalDaysEl.textContent = '--';
        checkinBtn.disabled = true;
        checkinBtn.textContent = '同步中...';
        if (messageEl) messageEl.textContent = '正在連線資料庫讀取簽到狀態...';

        if (!window.LogicAuth) {
            renderGuestView();
            return;
        }

        const auth = await window.LogicAuth.ready();
        if (auth.user && auth.profile) {
            renderUserView(auth.profile);
        } else {
            renderGuestView();
        }

        window.addEventListener('logic-auth-changed', (e) => {
            const detail = e.detail || {};
            if (detail.user && detail.profile) renderUserView(detail.profile);
            else renderGuestView();
        });
    }

    /* 2. 最新公告彈窗觸發備援 */
    function initAnnouncementTrigger() {
        document.addEventListener('click', (e) => {
            const annBtn = e.target.closest('#announcement-button');
            if (!annBtn) return;

            if (typeof window.loadAndShowAnnouncements === 'function') {
                window.loadAndShowAnnouncements(true);
            } else {
                LogicModal.show({
                    type: 'info',
                    title: '系統提示',
                    desc: '「樂知學」目前沒有未讀的新公告，系統運行正常。',
                    showCancel: false,
                    confirmText: '關閉'
                });
            }
        });
    }
})();