(() => {
    "use strict";

    const KEY = "yt_reload_enabled";
    const toggle = document.getElementById("toggle");

    chrome.storage.sync.get([KEY], (res) => {
        const enabled = res[KEY] !== false;
        toggle.checked = enabled;
    });

    toggle.addEventListener("change", () => {
        chrome.storage.sync.set({ [KEY]: toggle.checked });
    });
})();
