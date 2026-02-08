(() => {
    "use strict";

    console.log("[YouTube-Reload] content script loaded:", location.href);

    const STORAGE_KEY_ENABLED = "yt_reload_enabled";
    const LAST_URL_KEY = "YouTube-Reload::lastUrl";
    const DONE_URL_KEY = "YouTube-Reload::doneUrl";
    const TOAST_FLAG = "YouTube-Reload::showToastAfterReload";

    // 旧版の「動画IDごとのフラグ」が残っていると、ずっとalreadyReloaded=trueになり得るため掃除
    function cleanupLegacyFlags() {
        const legacyPrefix = "YouTube-Reload::reloaded::";
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
            const k = sessionStorage.key(i);
            if (k && k.startsWith(legacyPrefix)) {
                sessionStorage.removeItem(k);
            }
        }
    }

    function isWatchUrl(urlString) {
        try {
            const u = new URL(urlString);
            if (u.hostname !== "www.youtube.com" && u.hostname !== "m.youtube.com") {
                return false;
            }
            return u.pathname === "/watch" && u.searchParams.has("v");
        } catch {
            return false;
        }
    }

    function getEnabled() {
        return new Promise((resolve) => {
            chrome.storage.sync.get([STORAGE_KEY_ENABLED], (res) => {
                resolve(res[STORAGE_KEY_ENABLED] !== false);
            });
        });
    }

    function showToast(message) {
        const styleId = "yt-reload-toast-style";

        if (!document.getElementById(styleId)) {
            const style = document.createElement("style");
            style.id = styleId;
            style.textContent = `
                .yt-reload-toast {
                    position: fixed;
                    right: 16px;
                    bottom: 16px;
                    z-index: 2147483647;
                    padding: 10px 12px;
                    background: rgba(0, 0, 0, 0.85);
                    color: #ffffff;
                    border-radius: 10px;
                    font-size: 13px;
                    opacity: 0;
                    transform: translateY(6px);
                    transition: opacity 180ms ease, transform 180ms ease;
                    pointer-events: none;
                }
                .yt-reload-toast--show {
                    opacity: 1;
                    transform: translateY(0);
                }
            `;
            document.documentElement.appendChild(style);
        }

        const toast = document.createElement("div");
        toast.className = "yt-reload-toast";
        toast.textContent = message;

        document.documentElement.appendChild(toast);

        requestAnimationFrame(() => {
            toast.classList.add("yt-reload-toast--show");
        });

        setTimeout(() => {
            toast.classList.remove("yt-reload-toast--show");
            setTimeout(() => {
                toast.remove();
            }, 200);
        }, 1600);
    }

    function maybeShowToastAfterReload() {
        if (sessionStorage.getItem(TOAST_FLAG) !== "1") {
            return;
        }

        sessionStorage.removeItem(TOAST_FLAG);

        const run = () => {
            showToast("リロードされました");
        };

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", run, { once: true });
        } else {
            run();
        }
    }

    async function handleUrlChange(nextUrl, reason) {
        const enabled = await getEnabled();
        console.log("[YouTube-Reload] handleUrlChange:", { nextUrl, reason, enabled });

        // lastUrl は常に更新して、差分検知に使う
        const last = sessionStorage.getItem(LAST_URL_KEY) || "";
        sessionStorage.setItem(LAST_URL_KEY, nextUrl);

        if (!enabled) {
            return;
        }

        if (!isWatchUrl(nextUrl)) {
            return;
        }

        // この「URL」についてすでにリロード済みなら何もしない
        const doneUrl = sessionStorage.getItem(DONE_URL_KEY) || "";
        const shouldReload = doneUrl !== nextUrl;

        console.log("[YouTube-Reload] watch detected:", { doneUrl, shouldReload });

        if (!shouldReload) {
            return;
        }

        // リロード直前に「このURLはリロード済み」を記録（無限ループ防止）
        sessionStorage.setItem(DONE_URL_KEY, nextUrl);
        sessionStorage.setItem(TOAST_FLAG, "1");

        console.log("[YouTube-Reload] reload now");
        location.reload();
    }

    function start() {
        cleanupLegacyFlags();
        maybeShowToastAfterReload();

        sessionStorage.setItem(LAST_URL_KEY, location.href);
        handleUrlChange(location.href, "initial");

        // YouTube SPA遷移イベント
        window.addEventListener("yt-navigate-finish", () => {
            const last = sessionStorage.getItem(LAST_URL_KEY) || "";
            if (location.href !== last) {
                handleUrlChange(location.href, "yt-navigate-finish");
            }
        });

        // 保険：URLポーリング
        setInterval(() => {
            const last = sessionStorage.getItem(LAST_URL_KEY) || "";
            if (location.href !== last) {
                handleUrlChange(location.href, "polling");
            }
        }, 500);
    }

    start();
})();
