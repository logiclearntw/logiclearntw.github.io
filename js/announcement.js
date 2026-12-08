/**
 * 樂知學｜全新公告系統核心引擎 (js/announcement.js)
 * 架構：Supabase 資料庫驅動 + 純淨排版 Markdown 引擎 (支援內嵌圖片) + 新聞列表與沉浸閱讀
 * 修復：修正換行轉義順序，避免輸出字面 <br> 標籤
 */

(function () {
    const STORAGE_KEY_READ_ANNOS = 'logic_learn_read_announcements';

    // 標準 24x24 線性向量 SVG 圖示庫 (2.2px 描邊)
    const ICONS = {
        bell: `<svg viewBox="0 0 24 24"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg>`,
        arrowLeft: `<svg viewBox="0 0 24 24"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>`,
        close: `<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`,
        chevronRight: `<svg viewBox="0 0 24 24"><polyline points="9 18 15 12 9 6"></polyline></svg>`,
        pin: `<svg viewBox="0 0 24 24"><line x1="12" y1="17" x2="12" y2="22"></line><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a3 3 0 0 0-6 0v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V17z"></path></svg>`,
        external: `<svg viewBox="0 0 24 24"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`,
        document: `<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line></svg>`,
        infoClock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><polyline points="12 6 12 12 14 14"></polyline></svg>`
    };

    const CATEGORY_MAP = {
        notice: { label: '重要通知', class: 'tag-notice' },
        update: { label: '功能更新', class: 'tag-update' },
        event:  { label: '學習活動', class: 'tag-event' },
        alert:  { label: '緊急公告', class: 'tag-alert' }
    };

    // =========================================================
    // 專屬純淨 Markdown + 圖文排版解析器 (修復換行與安全性)
    // =========================================================
    function parseAnnouncementMarkdown(raw) {
        if (!raw) return '';
        let text = raw.trim();

        text = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

        const lines = text.split('\n');
        const blocks = [];
        let currentParagraph = [];
        let currentList = [];
        let listType = null;
        let currentQuote = [];

        function flushParagraph() {
            if (currentParagraph.length > 0) {
                const pText = currentParagraph.join('\n');
                if (pText.trim()) {
                    blocks.push(`<p class="anno-parsed-p">${parseInline(pText)}</p>`);
                }
                currentParagraph = [];
            }
        }

        function flushList() {
            if (currentList.length > 0) {
                const tag = listType === 'ol' ? 'ol' : 'ul';
                const itemsHtml = currentList.map(li => `<li>${parseInline(li)}</li>`).join('');
                blocks.push(`<${tag} class="anno-parsed-list">${itemsHtml}</${tag}>`);
                currentList = [];
                listType = null;
            }
        }

        function flushQuote() {
            if (currentQuote.length > 0) {
                const qText = currentQuote.join('\n');
                blocks.push(`<blockquote class="anno-parsed-quote">${parseInline(qText)}</blockquote>`);
                currentQuote = [];
            }
        }

        function flushAll() {
            flushParagraph();
            flushList();
            flushQuote();
        }

        for (let i = 0; i < lines.length; i++) {
            const line = lines[i].trim();

            if (!line) {
                flushAll();
                continue;
            }

            // 1. 內嵌圖片語法：![說明文字](圖片網址)
            const imgMatch = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/);
            if (imgMatch) {
                flushAll();
                const caption = imgMatch[1].trim();
                const src = imgMatch[2].trim();
                blocks.push(`
                    <figure class="anno-parsed-figure">
                        <img src="${escapeHtml(src)}" alt="${escapeHtml(caption)}" class="anno-parsed-img" loading="lazy">
                        ${caption ? `<figcaption class="anno-parsed-caption">${escapeHtml(caption)}</figcaption>` : ''}
                    </figure>
                `);
                continue;
            }

            // 2. 標題層級：### 標題 或 ## 標題
            const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
            if (headingMatch) {
                flushAll();
                blocks.push(`<h3 class="anno-parsed-heading">${parseInline(headingMatch[2])}</h3>`);
                continue;
            }

            // 3. 引用框：> 提示
            if (line.startsWith('>')) {
                flushParagraph();
                flushList();
                currentQuote.push(line.replace(/^>\s?/, ''));
                continue;
            }

            // 4. 無序清單：- 項目 或 * 項目
            const ulMatch = line.match(/^[-*]\s+(.+)$/);
            if (ulMatch) {
                flushParagraph();
                flushQuote();
                if (listType && listType !== 'ul') flushList();
                listType = 'ul';
                currentList.push(ulMatch[1]);
                continue;
            }

            // 5. 有序清單：1. 項目
            const olMatch = line.match(/^(\d+)\.\s+(.+)$/);
            if (olMatch) {
                flushParagraph();
                flushQuote();
                if (listType && listType !== 'ol') flushList();
                listType = 'ol';
                currentList.push(olMatch[2]);
                continue;
            }

            // 6. 分隔線：---
            if (/^(---|\*\*\*|___)$/.test(line)) {
                flushAll();
                blocks.push('<hr class="anno-parsed-hr">');
                continue;
            }

            // 7. 一般內文段落
            flushList();
            flushQuote();
            currentParagraph.push(line);
        }

        flushAll();
        return blocks.join('');
    }

    // 行內元素解析 (先保護標籤與轉義，最後再轉換換行)
    function parseInline(text) {
        if (!text) return '';

        const placeholders = [];
        const saveTag = (html) => {
            const idx = placeholders.length;
            placeholders.push(html);
            return `@@ANNO_PH_${idx}@@`;
        };

        // 行內圖片
        text = text.replace(/!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)/g, (_, alt, src) => {
            const caption = alt.trim();
            const fig = `
                <figure class="anno-parsed-figure">
                    <img src="${escapeHtml(src)}" alt="${escapeHtml(caption)}" class="anno-parsed-img" loading="lazy">
                    ${caption ? `<figcaption class="anno-parsed-caption">${escapeHtml(caption)}</figcaption>` : ''}
                </figure>
            `;
            return saveTag(fig);
        });

        // 超連結
        text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
            return saveTag(`<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="anno-parsed-link">${escapeHtml(label)}</a>`);
        });

        // 行內代碼
        text = text.replace(/`([^`]+)`/g, (_, code) => {
            return saveTag(`<code class="anno-parsed-code">${escapeHtml(code)}</code>`);
        });

        // 轉義純文字的 HTML 特殊符號 (此時 text 內仍為 \n，不會被轉成實體字元)
        text = text.replace(/[&<>"']/g, c => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[c]));

        // 粗體
        text = text.replace(/\*\*(.*?)\*\*/g, '<strong class="anno-parsed-bold">$1</strong>');

        // 斜體
        text = text.replace(/(^|[^*])\*(?!\*)(.*?)\*(?!\*)/g, '$1<em class="anno-parsed-italic">$2</em>');

        // 底線
        text = text.replace(/__(.*?)__/g, '<u class="anno-parsed-underline">$1</u>');

        // 刪除線
        text = text.replace(/~~(.*?)~~/g, '<s class="anno-parsed-strike">$1</s>');

        // 轉義完成後，再將段落內單換行安全替換為真實的 <br> 標籤
        text = text.replace(/\n/g, '<br>');

        // 還原受保護標籤
        text = text.replace(/@@ANNO_PH_(\d+)@@/g, (_, i) => placeholders[+i] || '');

        return text;
    }

    const AnnouncementEngine = {
        announcements: [],
        readIds: new Set(),
        hasFetched: false,

        init: async function () {
            this.loadLocalReadCache();
            this.injectStyles();
            this.injectDOM();
            this.bindEvents();
            await this.fetchAnnouncements();
        },

        ensureSupabase: async function () {
            if (window.supabaseClient) return window.supabaseClient;
            for (let i = 0; i < 50; i++) {
                if (window.supabaseClient) return window.supabaseClient;
                await new Promise(r => setTimeout(r, 100));
            }
            return window.supabaseClient || null;
        },

        loadLocalReadCache: function () {
            try {
                const cached = JSON.parse(localStorage.getItem(STORAGE_KEY_READ_ANNOS) || '[]');
                this.readIds = new Set(cached);
            } catch (e) {
                this.readIds = new Set();
            }
        },

        markAsRead: function (id) {
            if (!this.readIds.has(id)) {
                this.readIds.add(id);
                localStorage.setItem(STORAGE_KEY_READ_ANNOS, JSON.stringify(Array.from(this.readIds)));
                this.checkUnreadState();
                this.renderFeedView();
            }
        },

        markAllAsRead: function () {
            this.announcements.forEach(a => this.readIds.add(a.id));
            localStorage.setItem(STORAGE_KEY_READ_ANNOS, JSON.stringify(Array.from(this.readIds)));
            this.checkUnreadState();
            this.renderFeedView();
        },

        injectStyles: function () {
            if (document.getElementById('anno-engine-custom-styles')) return;
            const style = document.createElement('style');
            style.id = 'anno-engine-custom-styles';
            style.textContent = `
                @keyframes spin { 100% { transform: rotate(360deg); } }
                
                /* 新聞列表 */
                .anno-news-feed {
                    display: flex;
                    flex-direction: column;
                    gap: 12px;
                }
                .anno-news-row {
                    background: #ffffff;
                    border: 1.5px solid var(--color-border, #e2e8f0);
                    border-radius: 16px;
                    padding: 14px 18px;
                    display: flex;
                    align-items: center;
                    gap: 14px;
                    cursor: pointer;
                    transition: all var(--transition-fast, 160ms ease);
                    position: relative;
                }
                .anno-news-row:hover {
                    border-color: var(--anno-primary-border, #bfdbfe);
                    background: #f8fbff;
                    transform: translateY(-2px);
                    box-shadow: 0 4px 16px rgba(11, 118, 209, 0.08);
                }
                .anno-news-row.unread::before {
                    content: "";
                    position: absolute;
                    top: 14px;
                    left: -5px;
                    width: 7px;
                    height: 7px;
                    border-radius: 50%;
                    background: var(--anno-primary, #0b76d1);
                }
                .anno-news-row.pinned {
                    background: linear-gradient(145deg, #ffffff 0%, #fffdf5 100%);
                    border-color: #fde68a;
                }

                /* 獨立縮圖 */
                .anno-row-thumb {
                    width: 76px;
                    height: 56px;
                    border-radius: 10px;
                    overflow: hidden;
                    flex-shrink: 0;
                    background: #f1f5f9;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    border: 1px solid rgba(226, 232, 240, 0.8);
                }
                .anno-row-thumb img {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                }

                .anno-row-main {
                    display: flex;
                    flex-direction: column;
                    gap: 4px;
                    min-width: 0;
                    flex: 1;
                }
                .anno-row-meta {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                }
                .anno-row-title {
                    font-size: 15.5px;
                    font-weight: 850;
                    color: var(--color-text, #1e293b);
                    margin: 0;
                    line-height: 1.35;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                }
                .anno-news-row.read .anno-row-title {
                    color: #64748b;
                    font-weight: 700;
                }
                .anno-row-snippet {
                    font-size: 12.5px;
                    color: var(--color-text-muted, #94a3b8);
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    margin: 0;
                }
                .anno-row-arrow {
                    color: #cbd5e1;
                    width: 16px;
                    height: 16px;
                    flex-shrink: 0;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                }
                .anno-news-row:hover .anno-row-arrow {
                    color: var(--anno-primary, #0b76d1);
                    transform: translateX(2px);
                }
                .anno-row-arrow svg {
                    width: 16px !important;
                    height: 16px !important;
                    stroke: currentColor;
                    fill: none;
                    stroke-width: 2.5px;
                }

                /* 頂部導航按鈕 */
                .anno-modal-header {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    padding: 16px 20px;
                    border-bottom: 1px solid rgba(226, 232, 240, 0.8);
                    background: rgba(255, 255, 255, 0.95);
                    gap: 12px;
                }
                .anno-header-left {
                    display: flex;
                    align-items: center;
                    gap: 10px;
                    min-width: 0;
                }
                .btn-anno-back {
                    width: 34px;
                    height: 34px;
                    border-radius: 9px;
                    border: 1.5px solid var(--color-border, #e2e8f0);
                    background: #ffffff;
                    color: var(--color-text, #1e293b);
                    display: inline-flex;
                    align-items: center;
                    justify-content: center;
                    cursor: pointer;
                    flex-shrink: 0;
                    transition: all var(--transition-fast, 160ms ease);
                }
                .btn-anno-back:hover {
                    background: var(--anno-primary-light, #eaf5ff);
                    border-color: var(--anno-primary-border, #bfdbfe);
                    color: var(--anno-primary, #0b76d1);
                }
                .btn-anno-back svg {
                    width: 18px !important;
                    height: 18px !important;
                    stroke: currentColor;
                    fill: none;
                    stroke-width: 2.4px;
                }
                .btn-mark-all-read {
                    background: none;
                    border: none;
                    font-size: 12px;
                    font-weight: 750;
                    color: var(--anno-primary, #0b76d1);
                    cursor: pointer;
                    padding: 4px 8px;
                    border-radius: 6px;
                }
                .btn-mark-all-read:hover {
                    background: var(--anno-primary-light, #eaf5ff);
                }

                /* 詳細閱讀內文容器 */
                .anno-article-container {
                    display: flex;
                    flex-direction: column;
                }
                .anno-article-cover {
                    width: 100%;
                    max-height: 220px;
                    object-fit: cover;
                    border-radius: 14px;
                    border: 1px solid var(--color-border, #e2e8f0);
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.04);
                    margin-bottom: 16px;
                }
                .anno-article-title {
                    font-size: 23px;
                    font-weight: 850;
                    color: var(--color-text, #1e293b);
                    line-height: 1.35;
                    margin: 0 0 16px 0;
                    letter-spacing: -0.01em;
                }
                
                /* 純淨 Markdown 排版樣式 (同一色系) */
                .anno-article-content {
                    font-size: 15px;
                    line-height: 1.8;
                    color: #1e293b;
                    word-break: break-word;
                }
                .anno-parsed-p {
                    margin: 0 0 12px 0;
                    color: #1e293b;
                }
                .anno-parsed-p:last-child {
                    margin-bottom: 0;
                }
                .anno-parsed-bold {
                    font-weight: 800;
                    color: inherit;
                }
                .anno-parsed-italic {
                    font-style: italic;
                    color: inherit;
                }
                .anno-parsed-underline {
                    text-decoration: underline;
                    text-underline-offset: 3px;
                    color: inherit;
                }
                .anno-parsed-strike {
                    text-decoration: line-through;
                    opacity: 0.6;
                    color: inherit;
                }
                .anno-parsed-code {
                    background: #f1f5f9;
                    border: 1px solid #e2e8f0;
                    border-radius: 5px;
                    padding: 2px 6px;
                    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                    font-size: 0.9em;
                    color: #1e293b;
                }
                .anno-parsed-link {
                    color: var(--anno-primary, #0b76d1);
                    text-decoration: underline;
                    text-underline-offset: 3px;
                    font-weight: 700;
                    transition: opacity 0.15s;
                }
                .anno-parsed-link:hover {
                    opacity: 0.8;
                }
                .anno-parsed-heading {
                    font-size: 17.5px;
                    font-weight: 800;
                    color: #0f172a;
                    margin: 18px 0 8px 0;
                    line-height: 1.4;
                    letter-spacing: -0.01em;
                }
                .anno-parsed-list {
                    margin: 8px 0 14px 0;
                    padding-left: 20px;
                    line-height: 1.75;
                    color: #1e293b;
                }
                .anno-parsed-list li {
                    margin-bottom: 4px;
                }
                .anno-parsed-quote {
                    margin: 12px 0;
                    padding: 4px 0 4px 14px;
                    border-left: 3px solid #cbd5e1;
                    color: #475569;
                    font-size: 14.5px;
                    line-height: 1.7;
                    background: transparent;
                }
                .anno-parsed-hr {
                    border: 0;
                    border-top: 1px solid #e2e8f0;
                    margin: 16px 0;
                }
                
                /* 公告內嵌圖片樣式 */
                .anno-parsed-figure {
                    margin: 14px 0;
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                }
                .anno-parsed-img {
                    max-width: 100%;
                    height: auto;
                    border-radius: 10px;
                    border: 1px solid var(--color-border, #e2e8f0);
                    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.03);
                    display: block;
                }
                .anno-parsed-caption {
                    font-size: 12px;
                    color: var(--color-text-muted, #94a3b8);
                    font-weight: 600;
                    margin-top: 6px;
                    text-align: center;
                }

                .anno-action-row {
                    margin-top: 20px;
                    padding-top: 14px;
                    border-top: 1px dashed var(--color-border, #e2e8f0);
                }
            `;
            document.head.appendChild(style);
        },

        injectDOM: function () {
            if (document.getElementById('anno-center-overlay')) return;

            const overlay = document.createElement('div');
            overlay.id = 'anno-center-overlay';
            overlay.className = 'anno-modal-overlay';
            overlay.innerHTML = `
                <div class="anno-modal-card" id="anno-card-box">
                    <div class="anno-modal-header">
                        <div class="anno-header-left">
                            <button type="button" class="btn-anno-back" id="btn-anno-back" style="display:none;" onclick="AnnouncementEngine.renderFeedView()" title="返回列表">
                                ${ICONS.arrowLeft}
                            </button>
                            <div class="anno-header-icon" id="anno-header-icon">${ICONS.bell}</div>
                            <h2 class="anno-header-title" id="anno-header-title">公告與通知中心</h2>
                        </div>
                        <div style="display:flex; align-items:center; gap:8px;">
                            <button type="button" class="btn-mark-all-read" id="btn-mark-all-read" style="display:none;" onclick="AnnouncementEngine.markAllAsRead()">全部已讀</button>
                            <button type="button" class="btn-anno-close" onclick="AnnouncementEngine.close()" title="關閉">&times;</button>
                        </div>
                    </div>

                    <div class="anno-modal-body" id="anno-dynamic-body"></div>

                    <div class="anno-modal-footer" id="anno-modal-footer">
                        <span class="anno-count-indicator" id="anno-footer-count">--</span>
                        <button type="button" class="btn-anno-confirm" onclick="AnnouncementEngine.close()">關閉</button>
                    </div>
                </div>
            `;
            document.body.appendChild(overlay);

            overlay.onclick = (e) => {
                if (e.target === overlay) this.close();
            };
        },

        bindEvents: function () {
            document.addEventListener('click', (e) => {
                const trigger = e.target.closest('#announcement-button, [data-action="open-announcements"]');
                if (trigger) {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    this.open();
                }
            }, true);
        },

        fetchAnnouncements: async function () {
            const supabase = await this.ensureSupabase();
            if (!supabase) {
                this.hasFetched = true;
                return;
            }

            try {
                const now = new Date().toISOString();
                const { data, error } = await supabase
                    .from('announcements')
                    .select('*')
                    .eq('is_published', true)
                    .lte('starts_at', now)
                    .order('is_pinned', { ascending: false })
                    .order('starts_at', { ascending: false });

                if (error) throw error;
                this.announcements = data || [];
                this.hasFetched = true;
                this.checkUnreadState();
            } catch (err) {
                console.error("讀取公告失敗：", err);
                this.announcements = [];
                this.hasFetched = true;
            }
        },

        checkUnreadState: function () {
            const hasUnread = this.announcements.some(a => !this.readIds.has(a.id));
            const triggerBtns = document.querySelectorAll('#announcement-button, [data-action="open-announcements"]');
            triggerBtns.forEach(btn => {
                btn.setAttribute('data-has-unread', hasUnread ? 'true' : 'false');
            });
        },

        open: async function () {
            const overlay = document.getElementById('anno-center-overlay');
            if (!overlay) return;

            overlay.style.display = 'flex';
            void overlay.offsetWidth;
            overlay.classList.add('show');

            if (!this.hasFetched) {
                this.renderLoading();
                await this.fetchAnnouncements();
            }
            this.renderFeedView();
        },

        renderLoading: function () {
            const body = document.getElementById('anno-dynamic-body');
            body.innerHTML = `
                <div class="anno-empty-state">
                    <div style="width:32px; height:32px; border:3px solid #e2e8f0; border-top-color:var(--anno-primary, #0b76d1); border-radius:50%; animation:spin 0.8s linear infinite; margin-bottom:14px;"></div>
                    <div style="font-size:13.5px; font-weight:750; color:var(--color-text-muted);">正在同步最新公告...</div>
                </div>
            `;
        },

        close: function () {
            const overlay = document.getElementById('anno-center-overlay');
            if (!overlay) return;
            overlay.classList.remove('show');
            setTimeout(() => {
                overlay.style.display = 'none';
            }, 250);
        },

        // --- 視圖一：新聞清單模式 ---
        renderFeedView: function () {
            const body = document.getElementById('anno-dynamic-body');
            const title = document.getElementById('anno-header-title');
            const icon = document.getElementById('anno-header-icon');
            const backBtn = document.getElementById('btn-anno-back');
            const markAllBtn = document.getElementById('btn-mark-all-read');
            const footerCount = document.getElementById('anno-footer-count');

            title.innerText = "公告與通知中心";
            icon.style.display = 'flex';
            backBtn.style.display = 'none';

            if (this.announcements.length === 0) {
                markAllBtn.style.display = 'none';
                footerCount.innerText = "0 則公告";
                body.innerHTML = `
                    <div class="anno-empty-state">
                        <div class="anno-empty-icon-wrap">
                            ${ICONS.infoClock}
                        </div>
                        <h3 class="anno-empty-title">目前暫無新公告</h3>
                        <p class="anno-empty-desc">系統運作一切正常，祝您今天學習愉快！</p>
                    </div>
                `;
                return;
            }

            const unreadCount = this.announcements.filter(a => !this.readIds.has(a.id)).length;
            markAllBtn.style.display = unreadCount > 0 ? 'block' : 'none';
            footerCount.innerText = `共 ${this.announcements.length} 則動態 · ${unreadCount} 則未讀`;

            let feedHtml = `<div class="anno-news-feed">`;

            this.announcements.forEach(a => {
                const isRead = this.readIds.has(a.id);
                const isPinned = a.is_pinned;
                const cat = (a.category && CATEGORY_MAP[a.category]) ? CATEGORY_MAP[a.category] : null;
                
                const dateStr = new Date(a.starts_at || a.created_at).toLocaleDateString('zh-TW', {
                    month: 'numeric',
                    day: 'numeric'
                });

                const snippet = (a.content || '')
                    .replace(/!\[.*?\]\(.*?\)/g, '')
                    .replace(/[*_~`#>]/g, '')
                    .replace(/\s+/g, ' ')
                    .trim()
                    .slice(0, 42);

                const thumbHtml = a.thumbnail_url ? `
                    <div class="anno-row-thumb">
                        <img src="${escapeHtml(a.thumbnail_url)}" alt="縮圖" loading="lazy">
                    </div>
                ` : '';

                feedHtml += `
                    <div class="anno-news-row ${isRead ? 'read' : 'unread'} ${isPinned ? 'pinned' : ''}" 
                         onclick="AnnouncementEngine.openArticle('${a.id}')">
                        ${thumbHtml}
                        <div class="anno-row-main">
                            <div class="anno-row-meta">
                                ${cat ? `<span class="anno-tag ${cat.class}">${cat.label}</span>` : ''}
                                ${isPinned ? `<span class="anno-pinned-pill">${ICONS.pin} 置頂</span>` : ''}
                                <span class="anno-date-text">${dateStr}</span>
                            </div>
                            <h3 class="anno-row-title">${escapeHtml(a.title)}</h3>
                            <p class="anno-row-snippet">${escapeHtml(snippet)}...</p>
                        </div>
                        <div class="anno-row-arrow">
                            ${ICONS.chevronRight}
                        </div>
                    </div>
                `;
            });

            feedHtml += `</div>`;
            body.innerHTML = feedHtml;
        },

        // --- 視圖二：詳細公告閱讀 (換行修復) ---
        openArticle: function (id) {
            const article = this.announcements.find(a => a.id === id);
            if (!article) return;

            this.markAsRead(id);

            const body = document.getElementById('anno-dynamic-body');
            const title = document.getElementById('anno-header-title');
            const icon = document.getElementById('anno-header-icon');
            const backBtn = document.getElementById('btn-anno-back');
            const markAllBtn = document.getElementById('btn-mark-all-read');
            const footerCount = document.getElementById('anno-footer-count');

            markAllBtn.style.display = 'none';
            title.innerText = "公告詳情";
            icon.style.display = 'none';
            backBtn.style.display = 'inline-flex';

            const cat = (article.category && CATEGORY_MAP[article.category]) ? CATEGORY_MAP[article.category] : null;
            const fullDateStr = new Date(article.starts_at || article.created_at).toLocaleDateString('zh-TW', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });

            const parsedContentHtml = parseAnnouncementMarkdown(article.content || '');

            let actionBtnHtml = '';
            if (article.action_label && article.action_url) {
                actionBtnHtml = `
                    <div class="anno-action-row">
                        <a href="${escapeHtml(article.action_url)}" target="_blank" rel="noopener" class="anno-action-link">
                            <span>${escapeHtml(article.action_label)}</span>
                            ${ICONS.external}
                        </a>
                    </div>
                `;
            }

            footerCount.innerText = `發布於 ${fullDateStr}`;

            body.innerHTML = `
                <div class="anno-article-container">
                    ${article.banner_url ? `<img src="${escapeHtml(article.banner_url)}" class="anno-article-cover" alt="封面橫幅">` : ''}
                    
                    <div class="anno-meta-row">
                        ${cat ? `<span class="anno-tag ${cat.class}">${cat.label}</span>` : ''}
                        ${article.is_pinned ? `<span class="anno-pinned-pill">${ICONS.pin} 置頂</span>` : ''}
                        <span class="anno-date-text">${fullDateStr}</span>
                    </div>

                    <h1 class="anno-article-title">${escapeHtml(article.title)}</h1>

                    <div class="anno-article-content">
                        ${parsedContentHtml}
                    </div>

                    ${actionBtnHtml}
                </div>
            `;

            body.scrollTop = 0;
        }
    };

    function escapeHtml(str) {
        return (str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    window.AnnouncementEngine = AnnouncementEngine;
    window.loadAndShowAnnouncements = function () {
        AnnouncementEngine.open();
    };

    document.addEventListener('DOMContentLoaded', () => {
        AnnouncementEngine.init();
    });
})();