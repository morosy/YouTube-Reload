(() => {
    "use strict";

    const KEY = "yt_reload_enabled";
    const toggle = document.getElementById("toggle");
    const status = document.getElementById("status");

    function updateStatus(enabled) {
        status.textContent = enabled
            ? "有効：動画ページでリロードします"
            : "無効：リロードしません";
    }

    chrome.storage.sync.get([KEY], (res) => {
        const enabled = res[KEY] !== false;
        toggle.checked = enabled;
        updateStatus(enabled);
    });

    toggle.addEventListener("change", () => {
        const enabled = toggle.checked;
        chrome.storage.sync.set({ [KEY]: enabled });
        updateStatus(enabled);
    });
})();
