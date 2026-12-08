/**
 * 樂知學｜第二代學習平台 - 全站共用工具函式庫 (js/utils.js)
 * 核心功能：Markdown 解析、Ruby 漢字假名標註、TTS 語音合成、字串防護
 */

/**
 * 轉義 HTML 特殊字元，防止 XSS 攻擊
 */
function escapeHtml(text) {
    if (!text) return "";
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * 保留與還原被跳脫的 Markdown 字元
 */
function preserveEscapedMarkdown(text) {
    const raw = [];
    let output = text
        .replace(/\\(\[.*?\])/g, (match, p1) => {
            const key = `@@RAW${raw.length}@@`;
            raw.push(p1);
            return key;
        })
        .replace(/\\([*_~={}|\[\]`])/g, (match, p1) => {
            const key = `@@RAW${raw.length}@@`;
            raw.push(p1);
            return key;
        });
    return { output, raw };
}

function restoreEscapedMarkdown(text, raw) {
    return text.replace(/@@RAW(\d+)@@/g, (match, index) => raw[Number(index)] || '');
}

/**
 * 處理中日文夾雜或註釋括號 [文字|讀音] 轉換為 HTML 結構
 */
function parseBracketContent(content) {
    const pipeIndexes = [];
    for (let i = 0; i < content.length; i++) {
        if (content[i] === '|') pipeIndexes.push(i);
    }
    if (pipeIndexes.length >= 2) {
        const first = pipeIndexes[0];
        const last = pipeIndexes[pipeIndexes.length - 1];
        const text = content.slice(0, first);
        const sup = content.slice(first + 1, last);
        const id = content.slice(last + 1);
        if (!id) return `[${content}]`;

        const classes = ['anno-link'];
        if (/^\d+$/.test(id)) classes.push('anno-id-num');
        if (sup === '*') classes.push('anno-asterisk');
        if ((text || '').trim().length > 1 && /\s/.test(text)) classes.push('anno-multi');

        if (sup.startsWith('^')) {
            return `<span class="${classes.join(' ')}" data-id="${id}">${text}<sup class="anno-no">${sup.slice(1)}</sup></span>`;
        }
        if (sup) {
            if (/^\d+$/.test(sup) || sup === '*') {
                return `<span class="${classes.join(' ')}" data-id="${id}">${text}<sup class="anno-no">${sup}</sup></span>`;
            }
            return `<span class="${classes.join(' ')}" data-id="${id}">${text}${sup}</span>`;
        }
        return `<span class="${classes.join(' ')}" data-id="${id}">${text}</span>`;
    }
    if (pipeIndexes.length === 1) {
        const first = pipeIndexes[0];
        const text = content.slice(0, first);
        const second = content.slice(first + 1);
        if (/^\d+$/.test(second)) {
            return `<span class="anno-link anno-id-num" data-id="${second}">${text}<sup class="anno-no">${second}</sup></span>`;
        }
        if (second === '*') {
            return `<span class="anno-link anno-asterisk">${text}</span>`;
        }
        return `<ruby>${text}<rt>${second}</rt></ruby>`;
    }
    return `[${content}]`;
}

function stripBracketContent(content) {
    const pipeIndexes = [];
    for (let i = 0; i < content.length; i++) {
        if (content[i] === '|') pipeIndexes.push(i);
    }
    if (pipeIndexes.length >= 1) return content.slice(0, pipeIndexes[0]);
    return `[${content}]`;
}

/**
 * 樂知學專用 Markdown 解析器
 */
function parseMarkdown(text) {
    if (!text) return '';
    const escaped = preserveEscapedMarkdown(text);
    let html = escapeHtml(escaped.output);

    // 1. 超連結 [文字](連結)
    html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" class="md-link" target="_blank" rel="noopener">$1</a>');

    // 2. [!情境標註]
    html = html.replace(/\[\!(.*?)\]/g, '<span class="md-context">$1</span>');

    // 3. 註記與 Ruby 標註
    html = html.replace(/\[([^\]]*?)\]/g, (match, content) => parseBracketContent(content));

    // 4. 語法結構 {標籤}
    html = html.replace(/\{(.*?)\}/g, '<span class="md-tag">$1</span>');

    // 5. 粗體、斜體、螢光筆、刪除線、底線
    html = html.replace(/\*\*(.*?)\*\*/gs, '<span class="md-bold">$1</span>');
    html = html.replace(/\*(.*?)\*/gs, '<span class="md-italic">$1</span>');
    html = html.replace(/==(.*?)==/gs, '<span class="md-highlight">$1</span>');
    html = html.replace(/~~(.*?)~~/gs, '<span class="md-strike">$1</span>');
    html = html.replace(/__(.*?)__/g, '<span class="md-underline">$1</span>');
    html = html.replace(/```([^`]+?)```/g, '<code class="md-code">$1</code>');

    // 6. 換行
    html = html.replace(/\n/g, '<br>');

    return restoreEscapedMarkdown(html, escaped.raw);
}

/**
 * 清除 Markdown 格式（供 TTS 朗讀使用）
 */
function stripMarkdown(text) {
    if (!text) return '';
    const escaped = preserveEscapedMarkdown(text);
    let stripped = escaped.output
        .replace(/\[([^\]]*?)\]/g, (match, content) => stripBracketContent(content))
        .replace(/\[\!(.*?)\]/g, '')
        .replace(/\{(.*?)\}/g, '$1')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/==(.*?)==/g, '$1')
        .replace(/~~(.*?)~~/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/`([^`]+?)`/g, '$1');
    return restoreEscapedMarkdown(stripped, escaped.raw);
}

/**
 * Web Speech API 語音合成封裝
 */
function speak(text, lang = 'zh-TW', rate = 1.0, callback = null) {
    try {
        if (window.__suppressSpeak) { if (callback) callback(); return; }
        if (window.__lastAnnoClick && (Date.now() - window.__lastAnnoClick) < 800) { if (callback) callback(); return; }
    } catch (e) {}

    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();

    const cleanText = stripMarkdown(text);
    const utterance = new SpeechSynthesisUtterance(cleanText);
    const voices = window.speechSynthesis.getVoices();
    
    let selectedVoice = voices.find(v => v.lang === lang && (v.name.includes('Google') || v.name.includes('Online')));
    if (!selectedVoice) selectedVoice = voices.find(v => v.lang.includes(lang.split('-')[0]));
    
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.lang = lang;
    utterance.rate = rate;

    if (callback) utterance.onend = callback;
    window.speechSynthesis.speak(utterance);
}

/**
 * 全域日語假名切換開關 (Furigana Toggle)
 */
function toggleGlobalFurigana() {
    const isHidden = document.body.classList.toggle('hide-furigana');
    localStorage.setItem('setting_hide_furigana', isHidden);
    const btn = document.getElementById('btn-toggle-ruby');
    if (btn) btn.innerText = isHidden ? "顯示假名" : "隱藏假名";
    return isHidden;
}

// 初始化設定與點擊監聽防護
document.addEventListener('DOMContentLoaded', () => {
    const hidePref = localStorage.getItem('setting_hide_furigana') === 'true';
    if (hidePref) {
        document.body.classList.add('hide-furigana');
        const btn = document.getElementById('btn-toggle-ruby');
        if (btn) btn.innerText = "顯示假名";
    }
});

window.__lastAnnoClick = 0;
const ANNO_SELECTORS = '.anno-link, .word-chip, .example-word, .example-word-self';
document.addEventListener('pointerdown', (e) => {
    try {
        if (e.target && e.target.closest && e.target.closest(ANNO_SELECTORS)) {
            window.__lastAnnoClick = Date.now();
            window.__suppressSpeak = true;
            setTimeout(() => { window.__suppressSpeak = false; }, 1200);
        }
    } catch (err) {}
}, true);