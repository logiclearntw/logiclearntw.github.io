/**
 * 樂知學 - Supabase 全域連線設定檔 (js/supabase-config.js)
 */

// 請將引號內的內容替換為你在步驟四取得的資訊：
const SUPABASE_URL = 'https://jvcbhwxmlsmuitkwcodt.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp2Y2Jod3htbHNtdWl0a3djb2R0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIzMTU5ODQsImV4cCI6MjEwNzg5MTk4NH0.lhGzuIJDX9ARPP4nMZWZ4d75KZZ9zQuVjgcapqNo880';

(function() {
    if (window.supabase && window.supabase.createClient) {
        try {
            window.supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            console.log("✅ 樂知學資料庫連線已就緒");
        } catch (err) {
            console.error("❌ Supabase 初始化失敗:", err);
        }
    } else {
        console.warn("⚠️ 尚未載入 Supabase SDK，將運行於本地離線模式。");
    }
})();