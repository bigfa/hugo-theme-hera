import farallonActions from "./action.ts";
import Douban from "./db.ts";
import { farallonComment } from "./comment.ts";
import imgZoom from "./zoom.ts";
import { escapeHtml } from "./utils.ts";

interface HeraI18n {
    action?: {
        alreadyLiked?: string;
        likedSuccess?: string;
    };
    comment?: {
        older?: string;
        newer?: string;
        success?: string;
        error?: string;
        validationError?: string;
        reply?: string;
    };
    db?: {
        done?: string;
        doing?: string;
        mark?: string;
        marked?: string;
    };
    theme?: {
        dark?: string;
        light?: string;
        auto?: string;
    };
}

declare global {
    interface Window {
        DEFAULT_THEME?: string;
        actionDomain: string;
        dbAPIBase: string;
        viewText: string;
        noComment: string;
        zoom: boolean | string;
        heraI18n?: HeraI18n;
    }
}

type ThemeMode = "dark" | "light" | "auto";

function normalizeTheme(value: string | null | undefined): ThemeMode {
    if (value === "dark" || value === "light" || value === "auto") {
        return value;
    }
    return "auto";
}

class noteBase {
    constructor() {
        this.initThemeSwitch();
        this.initBack2Top();
        this.initMobileNav();
        this.initMobileSearch();
    }

    private applyTheme(mode: ThemeMode) {
        localStorage.setItem("theme", mode);
        document.body.classList.remove("dark", "auto");
        if (mode === "dark") {
            document.body.classList.add("dark");
        } else if (mode === "auto") {
            document.body.classList.add("auto");
        }
    }

    initThemeSwitch() {
        const footer = document.querySelector(".hFooter");
        if (!footer) return;

        const stored = localStorage.getItem("theme");
        const theme = normalizeTheme(stored || window.DEFAULT_THEME);
        this.applyTheme(theme);

        const themeI18n = window.heraI18n?.theme;
        const darkLabel = escapeHtml(themeI18n?.dark || "Dark theme");
        const lightLabel = escapeHtml(themeI18n?.light || "Light theme");
        const autoLabel = escapeHtml(themeI18n?.auto || "System theme");

        const html = `<div class="hThemeSwitcher" role="group" aria-label="Theme">
<button type="button" class="${
            theme === "dark" ? "is-active" : ""
        }" data-action-value="dark" aria-label="${darkLabel}" title="${darkLabel}" aria-pressed="${
            theme === "dark" ? "true" : "false"
        }">
<svg fill="none" height="24" shape-rendering="geometricPrecision" stroke="currentColor" stroke-linecap="round"
    stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="24" aria-hidden="true"
    style="color: currentcolor; width: 16px; height: 16px;">
    <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"></path>
</svg>
</button>
<button type="button" class="${
            theme === "light" ? "is-active" : ""
        }" data-action-value="light" aria-label="${lightLabel}" title="${lightLabel}" aria-pressed="${
            theme === "light" ? "true" : "false"
        }">
<svg fill="none" height="24" shape-rendering="geometricPrecision" stroke="currentColor" stroke-linecap="round"
    stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="24" aria-hidden="true"
    style="color: currentcolor; width: 16px; height: 16px;">
    <circle cx="12" cy="12" r="5"></circle>
    <path d="M12 1v2"></path>
    <path d="M12 21v2"></path>
    <path d="M4.22 4.22l1.42 1.42"></path>
    <path d="M18.36 18.36l1.42 1.42"></path>
    <path d="M1 12h2"></path>
    <path d="M21 12h2"></path>
    <path d="M4.22 19.78l1.42-1.42"></path>
    <path d="M18.36 5.64l1.42-1.42"></path>
</svg>
</button>
<button type="button" class="${
            theme === "auto" ? "is-active" : ""
        }" data-action-value="auto" aria-label="${autoLabel}" title="${autoLabel}" aria-pressed="${
            theme === "auto" ? "true" : "false"
        }">
<svg fill="none" height="24" shape-rendering="geometricPrecision" stroke="currentColor" stroke-linecap="round"
    stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="24" aria-hidden="true"
    style="color: currentcolor; width: 16px; height: 16px;">
    <rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect>
    <path d="M8 21h8"></path>
    <path d="M12 17v4"></path>
</svg>
</button>
</div>`;

        footer.insertAdjacentHTML("beforeend", html);
        const buttons = footer.querySelectorAll<HTMLButtonElement>(
            ".hThemeSwitcher button"
        );
        buttons.forEach((button) => {
            button.addEventListener("click", () => {
                if (button.classList.contains("is-active")) return;
                const nextMode = normalizeTheme(button.dataset.actionValue);
                buttons.forEach((item) => {
                    item.classList.remove("is-active");
                    item.setAttribute("aria-pressed", "false");
                });
                this.applyTheme(nextMode);
                button.classList.add("is-active");
                button.setAttribute("aria-pressed", "true");
            });
        });
    }

    initBack2Top() {
        const backToTop = document.querySelector<HTMLElement>(".hBackTop");
        if (!backToTop) return;

        window.addEventListener(
            "scroll",
            () => {
                const top =
                    window.scrollY || document.documentElement.scrollTop;
                backToTop.classList.toggle("is-active", top > 200);
            },
            { passive: true }
        );

        backToTop.addEventListener("click", () => {
            window.scrollTo({ top: 0, behavior: "smooth" });
        });
    }

    initMobileNav() {
        const menuButton = document.querySelector<HTMLElement>(".menu--icon");
        const nav = document.querySelector<HTMLElement>(".site--nav");
        const mask = document.querySelector<HTMLElement>(".mask");
        if (!menuButton || !nav) return;

        const closeMenu = () => {
            nav.classList.remove("is-active");
            document.body.classList.remove("menu--actived");
            menuButton.setAttribute("aria-expanded", "false");
        };

        const toggleMenu = () => {
            const isOpen = nav.classList.toggle("is-active");
            document.body.classList.toggle("menu--actived", isOpen);
            menuButton.setAttribute("aria-expanded", isOpen ? "true" : "false");
        };

        menuButton.addEventListener("click", toggleMenu);
        mask?.addEventListener("click", closeMenu);
        nav.querySelectorAll("a").forEach((link) => {
            link.addEventListener("click", closeMenu);
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && nav.classList.contains("is-active")) {
                closeMenu();
            }
        });
    }

    initMobileSearch() {
        const searchButton =
            document.querySelector<HTMLElement>(".search--icon");
        if (!searchButton) return;

        searchButton.addEventListener("click", () => {
            const isOpen = document.body.classList.toggle("search--actived");
            searchButton.setAttribute(
                "aria-expanded",
                isOpen ? "true" : "false"
            );
            if (isOpen) {
                const input =
                    document.querySelector<HTMLInputElement>("#search-input");
                input?.focus({ preventScroll: true });
            }
        });
    }
}

new noteBase();

new farallonActions({
    singleSelector: ".hArticle",
    articleSelector: ".hBlock--item, .hCard--item",
    text: window.viewText,
    actionDomain: window.actionDomain,
});

new Douban({
    baseAPI: window.dbAPIBase,
    container: ".db--container",
});

new farallonComment({
    actionDomain: window.actionDomain,
});

if (window.zoom === true || window.zoom === "true") {
    new imgZoom();
}
