/* ============================================================
   DuoBang 多帮 · Service Worker 注册
   源: index.html 第 19656-19664 行
   由原内联 <script> 迁移：仅新增本注释并去掉首尾空行，其余代码逐字节一致。
   ============================================================ */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js')
        .then(reg => console.log('Service Worker 注册成功！'))
        .catch(err => console.log('Service Worker 注册失败：', err));
    });
  }
