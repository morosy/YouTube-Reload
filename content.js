(() => {
    "use strict";

    const STORAGE_KEY_ENABLED = "yt_reload_enabled";
    const RELOADED_PREFIX = "YouTube-Reload::reloaded::";
    const LAST_URL_KEY = "YouTube-Reload::lastUrl";

    function isWatchUrl(urlString) {
        try {
            const u = new URL(urlString);
            return u.hostname === "www.youtube.com" && u.pathname === "/watch" && u.searchParams.has("v");
        } catch {
            return false;
        }
    }

    function canonicalWatchKey(urlString) {
        // 「この遷移先はリロード済み」を判定するキー
        // v パラメータだけで管理したいなら `v=${id}` のみにしてもOK
        const u = new URL(urlString);
        const v = u.searchParams.get("v") || "";
        return `${RELOADED_PREFIX}v=${v}`;
    }

    function getEnabled() {
        return new Promise((resolve) => {
            chrome.storage.sync.get([STORAGE_KEY_ENABLED], (res) => {
                // 初回は enabled=true 扱い
                resolve(res[STORAGE_KEY_ENABLED] !== false);
            });
        });
    }

    async function handleUrlChange(nextUrl) {
        const enabled = await getEnabled();
        if (!enabled) {
            return;
        }

        if (!isWatchUrl(nextUrl)) {
            sessionStorage.setItem(LAST_URL_KEY, nextUrl);
            return;
        }

        const key = canonicalWatchKey(nextUrl);
        const alreadyReloaded = sessionStorage.getItem(key) === "1";

        if (!alreadyReloaded) {
            // 先にフラグを立てる(reload後も sessionStorage は残るので無限ループしない)
            sessionStorage.setItem(key, "1");
            sessionStorage.setItem(LAST_URL_KEY, nextUrl);

            // 1回だけリロード
            location.reload();
            return;
        }

        sessionStorage.setItem(LAST_URL_KEY, nextUrl);
    }

    // --- SPA対策：history API をフックしてURL変化イベントを作る ---
    function hookHistory() {
        const _pushState = history.pushState;
        const _replaceState = history.replaceState;

        history.pushState = function (...args) {
            const ret = _pushState.apply(this, args);
            window.dispatchEvent(new Event("yt-urlchange"));
            return ret;
        };

        history.replaceState = function (...args) {
            const ret = _replaceState.apply(this, args);
            window.dispatchEvent(new Event("yt-urlchange"));
            return ret;
        };

        window.addEventListener("popstate", () => {
            window.dispatchEvent(new Event("yt-urlchange"));
        });
    }

    function start() {
        hookHistory();

        // 初回ロード時
        handleUrlChange(location.href);

        // URL変化時
        window.addEventListener("yt-urlchange", () => {
            const last = sessionStorage.getItem(LAST_URL_KEY) || "";
            const now = location.href;
            if (now !== last) {
                handleUrlChange(now);
            }
        });

        // YouTube側変更への耐性
        setInterval(() => {
            const last = sessionStorage.getItem(LAST_URL_KEY) || "";
            const now = location.href;
            if (now !== last) {
                handleUrlChange(now);
            }
        }, 800);
    }

    start();
})();
