export function escapeHtml(value: unknown): string {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function sanitizeUrl(value: unknown): string {
    const raw = String(value ?? "").trim();
    if (!raw) return "";
    if (
        raw.startsWith("/") ||
        raw.startsWith("./") ||
        raw.startsWith("../") ||
        raw.startsWith("#")
    ) {
        return raw;
    }
    try {
        const parsed = new URL(raw, window.location.origin);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
            return raw;
        }
    } catch {
        return "";
    }
    return "";
}

export function normalizeBaseUrl(value: unknown): string {
    const raw = String(value ?? "").trim();
    if (!raw) return "";
    return raw.endsWith("/") ? raw : raw + "/";
}

export class farallonHelper {
    getCookie(name: string): string {
        if (!document.cookie) return "";
        const prefix = `${name}=`;
        const parts = document.cookie.split(";");
        for (const part of parts) {
            const trimmed = part.trim();
            if (trimmed.startsWith(prefix)) {
                const raw = trimmed.slice(prefix.length);
                try {
                    return decodeURIComponent(raw);
                } catch {
                    return raw;
                }
            }
        }
        return "";
    }

    setCookie(name: string, value: string, days: number) {
        const date = new Date();
        date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
        const expires = `expires=${date.toUTCString()}`;
        document.cookie = `${name}=${encodeURIComponent(
            value
        )};${expires};path=/;SameSite=Lax`;
    }

    showNotice(message: unknown, type: string = "success") {
        const notice = document.createElement("div");
        notice.className = `notice--wrapper notice--${type}`;
        notice.setAttribute("role", "status");
        notice.setAttribute("aria-live", "polite");
        notice.textContent = String(message ?? "");

        document.body.appendChild(notice);
        notice.classList.add("is-active");
        window.setTimeout(() => {
            notice.remove();
        }, 3000);
    }
}
