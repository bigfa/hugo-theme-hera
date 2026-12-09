import { escapeHtml, normalizeBaseUrl, sanitizeUrl } from "./utils";

interface StatusObject {
    name: string;
    value: string;
}

interface DoubanConfig {
    baseAPI: string;
    container: string;
    types?: Array<string>;
    onChange?: (value: string) => void;
}

interface DoubanObject {
    subject_id?: string;
    name: string;
    card_subtitle?: string;
    remark?: string;
    create_time: string;
    douban_score: string | number;
    link: string;
    type?: string;
    poster: string;
    pubdate?: string;
    year?: string | number;
    status?: string;
}

class Douban {
    readonly ver: string;
    type: string;
    finished: boolean;
    loading: boolean;
    paged: number;
    genre_list: Array<StatusObject>;
    subjects: Array<DoubanObject>;
    status: string;
    baseAPI: string;
    types: Array<string>;
    container: string;

    constructor(config: DoubanConfig) {
        this.container = config.container;
        this.types = config.types ?? [
            "movie",
            "book",
            "music",
            "game",
            "drama",
        ];
        this.baseAPI = normalizeBaseUrl(config.baseAPI);
        this.ver = "1.0.7";
        this.type = "movie";
        this.status = "done";
        this.finished = false;
        this.loading = false;
        this.paged = 1;
        const dbI18n = window.heraI18n?.db;
        this.genre_list = [
            { name: dbI18n?.done || "已看", value: "done" },
            { name: dbI18n?.doing || "在看", value: "doing" },
            { name: dbI18n?.mark || "想看", value: "mark" },
        ];
        this.subjects = [];
        if (this.baseAPI) {
            this._create();
        }
    }

    private _scoreWidth(score: unknown): number {
        const num = Number(score);
        if (!Number.isFinite(num) || num <= 0) return 0;
        return Math.max(0, Math.min(100, Math.round(num * 10)));
    }

    private _setLoaderVisible(visible: boolean): void {
        const loader = document.querySelector<HTMLElement>(
            `${this.container} .lds-ripple`
        );
        if (!loader) return;
        loader.classList.toggle("u-hide", !visible);
    }

    on(event: string, selector: string, callback: EventListener) {
        document.querySelectorAll(selector).forEach((item) => {
            item.addEventListener(event, callback);
        });
    }

    _handleGenreClick(): void {
        this.on("click", `${this.container} .db--genreItem`, (event: Event) => {
            const self = event.currentTarget as HTMLElement;
            if (self.classList.contains("is-active")) return;

            const listEl = document.querySelector(`${this.container} .db--list`);
            if (listEl) listEl.innerHTML = "";
            this._setLoaderVisible(true);

            this.status = self.dataset.status || "done";
            this._renderGenre();
            this.paged = 1;
            this.finished = false;
            this.subjects = [];
            this._fetchData();
        });
    }

    _renderTypes(): void {
        const navEl = document.querySelector(`${this.container} .db--nav`);
        if (!navEl) return;
        navEl.innerHTML = this.types
            .map((item) => {
                const isActive = this.type === item;
                const safeItem = escapeHtml(item);
                return `<button type="button" class="db--navItem JiEun${
                    isActive ? " current" : ""
                }" data-type="${safeItem}" aria-pressed="${
                    isActive ? "true" : "false"
                }">${safeItem}</button>`;
            })
            .join("");
        this._handleNavClick();
    }

    _renderGenre(): void {
        const genresEl = document.querySelector(`${this.container} .db--genres`);
        if (!genresEl) return;
        genresEl.innerHTML = this.genre_list
            .map((item) => {
                const isActive = this.status === item.value;
                return `<button type="button" class="db--genreItem${
                    isActive ? " is-active" : ""
                }" data-status="${escapeHtml(item.value)}" aria-pressed="${
                    isActive ? "true" : "false"
                }">${escapeHtml(item.name)}</button>`;
            })
            .join("");
        this._handleGenreClick();
    }

    _fetchData(): void {
        if (this.loading) return;
        this.loading = true;
        this._setLoaderVisible(true);

        const params = new URLSearchParams({
            paged: this.paged.toString(),
            type: this.type,
            status: this.status,
        });
        fetch(`${this.baseAPI}list?${params.toString()}`)
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data: { results?: DoubanObject[] }) => {
                const results = Array.isArray(data?.results)
                    ? data.results
                    : [];
                if (results.length > 0) {
                    const listEl = document.querySelector(
                        `${this.container} .db--list`
                    );
                    this.subjects = [...this.subjects, ...results];
                    if (listEl?.classList.contains("db--list__card")) {
                        this._renderDateTemplate();
                    } else {
                        this._renderListTemplate();
                    }
                } else {
                    this.finished = true;
                }
            })
            .catch(() => {
                this.finished = true;
            })
            .finally(() => {
                this.loading = false;
                this._setLoaderVisible(false);
            });
    }

    _renderDateTemplate(): void {
        const listEl = document.querySelector(`${this.container} .db--list`);
        if (!listEl) return;

        const grouped = this.subjects.reduce<Record<string, DoubanObject[]>>(
            (acc, item) => {
                const date = new Date(item.create_time);
                const validDate = !Number.isNaN(date.getTime());
                const key = validDate
                    ? `${date.getFullYear()}-${String(
                          date.getMonth() + 1
                      ).padStart(2, "0")}`
                    : "----";
                if (!Object.prototype.hasOwnProperty.call(acc, key)) {
                    acc[key] = [];
                }
                acc[key].push(item);
                return acc;
            },
            {}
        );

        let html = "";
        for (const key of Object.keys(grouped)) {
            const [year = "", month = ""] = key.split("-");
            html += `<div class="db--listBydate"><div class="db--titleDate"><div class="db--titleDate__day">${escapeHtml(
                month
            )}</div><div class="db--titleDate__month">${escapeHtml(
                year
            )}</div></div><div class="db--dateList__card">`;
            html += grouped[key]
                .map((movie) => {
                    const safeName = escapeHtml(movie.name);
                    const safePoster = escapeHtml(sanitizeUrl(movie.poster));
                    const safeLink = escapeHtml(sanitizeUrl(movie.link));
                    const score = Number(movie.douban_score);
                    const yearVal = Number(movie.year);
                    const scoreHtml =
                        Number.isFinite(score) && score > 0
                            ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.1l5.82 3.682c1.066.675 2.37-.322 2.09-1.584l-1.543-6.926 5.146-4.667c.94-.85.435-2.465-.799-2.567l-6.773-.602L13.29.89a1.38 1.38 0 0 0-2.581 0l-2.65 6.53-6.774.602C.052 8.126-.453 9.74.486 10.59l5.147 4.666-1.542 6.926c-.28 1.262 1.023 2.26 2.09 1.585L12 20.099z"></path></svg>${escapeHtml(
                                  movie.douban_score
                              )}`
                            : "";
                    const yearHtml =
                        Number.isFinite(yearVal) && yearVal > 0
                            ? `${scoreHtml ? " · " : ""}${escapeHtml(
                                  movie.year
                              )}`
                            : "";
                    const titleHtml = safeLink
                        ? `<a href="${safeLink}" target="_blank" rel="noopener noreferrer">${safeName}</a>`
                        : safeName;
                    return `<div class="db--item${
                        this.type === "music" ? " db--item__music" : ""
                    }"><img src="${safePoster}" alt="${safeName}" loading="lazy" referrerpolicy="no-referrer" class="db--image"><div class="db--score">${scoreHtml}${yearHtml}</div><div class="db--title">${titleHtml}</div></div>`;
                })
                .join("");
            html += `</div></div>`;
        }
        listEl.innerHTML = html;
    }

    _renderListTemplate(): void {
        const listEl = document.querySelector(`${this.container} .db--list`);
        if (!listEl) return;

        listEl.innerHTML = this.subjects
            .map((item) => {
                const safeName = escapeHtml(item.name);
                const safePoster = escapeHtml(sanitizeUrl(item.poster));
                const safeLink = escapeHtml(sanitizeUrl(item.link));
                const safeTime = escapeHtml(item.create_time);
                const score = Number(item.douban_score);
                const scoreHtml =
                    Number.isFinite(score) && score > 0
                        ? `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 20.1l5.82 3.682c1.066.675 2.37-.322 2.09-1.584l-1.543-6.926 5.146-4.667c.94-.85.435-2.465-.799-2.567l-6.773-.602L13.29.89a1.38 1.38 0 0 0-2.581 0l-2.65 6.53-6.774.602C.052 8.126-.453 9.74.486 10.59l5.147 4.666-1.542 6.926c-.28 1.262 1.023 2.26 2.09 1.585L12 20.099z"></path></svg>${escapeHtml(
                              item.douban_score
                          )}`
                        : "";
                const yearHtml = item.year
                    ? `${scoreHtml ? " · " : ""}${escapeHtml(item.year)}`
                    : "";
                const titleHtml = safeLink
                    ? `<a href="${safeLink}" target="_blank" rel="noopener noreferrer">${safeName}</a>`
                    : safeName;
                return `<div class="db--item"><img src="${safePoster}" alt="${safeName}" loading="lazy" referrerpolicy="no-referrer" class="db--image"><div class="ipc-signpost">${safeTime}</div><div class="db--score">${scoreHtml}${yearHtml}</div><div class="db--title">${titleHtml}</div></div>`;
            })
            .join("");
    }

    _handleScroll(): void {
        window.addEventListener(
            "scroll",
            () => {
                if (this.loading || this.finished) return;
                const moreElement = document.querySelector<HTMLElement>(
                    `${this.container} .block-more`
                );
                if (!moreElement) return;
                const rect = moreElement.getBoundingClientRect();
                if (rect.top <= window.innerHeight + 100) {
                    this.paged += 1;
                    this._fetchData();
                }
            },
            { passive: true }
        );
    }

    _handleNavClick(): void {
        this.on("click", `${this.container} .db--navItem`, (event: Event) => {
            const self = event.currentTarget as HTMLElement;
            if (self.classList.contains("current")) return;

            this.status = "done";
            this.type = self.dataset.type || "movie";
            this._renderGenre();
            const listEl = document.querySelector(`${this.container} .db--list`);
            if (listEl) listEl.innerHTML = "";
            this._setLoaderVisible(true);

            document
                .querySelectorAll(`${this.container} .db--navItem`)
                .forEach((btn) => {
                    btn.classList.remove("current");
                    btn.setAttribute("aria-pressed", "false");
                });
            self.classList.add("current");
            self.setAttribute("aria-pressed", "true");

            this.paged = 1;
            this.finished = false;
            this.subjects = [];
            this._fetchData();
        });
    }

    _create(): void {
        const container = document.querySelector<HTMLElement>(this.container);
        if (container) {
            container.innerHTML = `<nav class="db--nav"></nav>
            <div class="db--genres"></div>
            <div class="db--list db--list__card"></div>
            <div class="block-more block-more__centered">
                <div class="lds-ripple"></div>
            </div>`;
            this._renderGenre();
            this._renderTypes();
            this._fetchData();
            this._handleScroll();
        }

        document.querySelectorAll<HTMLElement>(".js-db").forEach((db) => {
            const id = (db.dataset.id ?? "").trim();
            const type = (db.dataset.type ?? "").trim();
            const nodeParent = db.parentNode as HTMLElement | null;
            if (!id || !type || !nodeParent) return;

            fetch(
                `${this.baseAPI}${encodeURIComponent(
                    type
                )}/${encodeURIComponent(id)}`
            )
                .then((res) => {
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return res.json();
                })
                .then((payload: { data?: DoubanObject }) => {
                    if (!payload?.data) return;
                    const data = payload.data;
                    const safeName = escapeHtml(data.name);
                    const safePoster = escapeHtml(sanitizeUrl(data.poster));
                    const safeLink = escapeHtml(sanitizeUrl(data.link));
                    const safeSubtitle = escapeHtml(data.card_subtitle);
                    const safeScore = escapeHtml(data.douban_score);
                    const pct = this._scoreWidth(data.douban_score);

                    const node = document.createElement("div");
                    node.classList.add("doulist-item");
                    node.innerHTML = `<div class="doulist-subject">
                        <div class="doulist-post"><img decoding="async" loading="lazy" referrerpolicy="no-referrer" src="${safePoster}" alt="${safeName}"></div>
                        <div class="doulist-content">
                            <div class="doulist-title"><a href="${safeLink}" class="cute" target="_blank" rel="external nofollow noopener noreferrer">${safeName}</a></div>
                            <div class="rating"><span class="allstardark"><span class="allstarlight" style="width:${pct}%;--width:${pct}%"></span></span><span class="rating_nums">${safeScore}</span></div>
                            <div class="abstract">${safeSubtitle}</div>
                        </div>
                    </div>`;
                    nodeParent.replaceWith(node);
                })
                .catch(() => {});
        });

        document
            .querySelectorAll<HTMLElement>(".db--collection")
            .forEach((item) => {
                this._fetchCollection(item);
            });
    }

    _fetchCollection(item: HTMLElement): void {
        const styleType = item.dataset.style || "card";
        const params = new URLSearchParams({
            type: item.dataset.type || "movie",
            paged: "1",
        });
        if (item.dataset.start) params.set("start_time", item.dataset.start);
        if (item.dataset.end) params.set("end_time", item.dataset.end);

        fetch(`${this.baseAPI}list?${params.toString()}`)
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((payload: DoubanObject[] | { results?: DoubanObject[] }) => {
                const list = Array.isArray(payload)
                    ? payload
                    : Array.isArray(payload?.results)
                    ? payload.results
                    : [];
                if (list.length === 0) return;

                const markedPrefix = escapeHtml(
                    window.heraI18n?.db?.marked || "Marked"
                );

                if (styleType === "card") {
                    item.innerHTML += list
                        .map((movie) => {
                            const safeName = escapeHtml(movie.name);
                            const safePoster = escapeHtml(
                                sanitizeUrl(movie.poster)
                            );
                            const safeLink = escapeHtml(
                                sanitizeUrl(movie.link)
                            );
                            const safeTime = escapeHtml(movie.create_time);
                            const safeScore = escapeHtml(movie.douban_score);
                            const safeSubtitle = escapeHtml(
                                movie.card_subtitle
                            );
                            const pct = this._scoreWidth(movie.douban_score);
                            return `<div class="doulist-item">
                                <div class="doulist-subject">
                                    <div class="db--viewTime">${markedPrefix} ${safeTime}</div>
                                    <div class="doulist-post"><img loading="lazy" referrerpolicy="no-referrer" src="${safePoster}" alt="${safeName}"></div>
                                    <div class="doulist-content">
                                        <div class="doulist-title"><a href="${safeLink}" class="cute" target="_blank" rel="external nofollow noopener noreferrer">${safeName}</a></div>
                                        <div class="rating"><span class="allstardark"><span class="allstarlight" style="width:${pct}%;--width:${pct}%"></span></span><span class="rating_nums">${safeScore}</span></div>
                                        <div class="abstract">${safeSubtitle}</div>
                                    </div>
                                </div>
                            </div>`;
                        })
                        .join("");
                } else {
                    const grouped = list.reduce<Record<string, DoubanObject[]>>(
                        (acc, entry) => {
                            const key = entry.create_time || "";
                            if (
                                !Object.prototype.hasOwnProperty.call(acc, key)
                            ) {
                                acc[key] = [];
                            }
                            acc[key].push(entry);
                            return acc;
                        },
                        {}
                    );
                    let html = "";
                    for (const key of Object.keys(grouped)) {
                        html += `<div class="db--date">${escapeHtml(
                            key
                        )}</div><div class="db--dateList">`;
                        html += grouped[key]
                            .map((movie) => {
                                const safeName = escapeHtml(movie.name);
                                const safePoster = escapeHtml(
                                    sanitizeUrl(movie.poster)
                                );
                                const safeLink = escapeHtml(
                                    sanitizeUrl(movie.link)
                                );
                                const safeScore = escapeHtml(
                                    movie.douban_score
                                );
                                const safeDesc = escapeHtml(
                                    movie.remark || movie.card_subtitle || ""
                                );
                                const pct = this._scoreWidth(
                                    movie.douban_score
                                );
                                return `<div class="db--card__list">
                                    <img loading="lazy" referrerpolicy="no-referrer" src="${safePoster}" alt="${safeName}">
                                    <div>
                                        <div class="title"><a href="${safeLink}" class="cute" target="_blank" rel="external nofollow noopener noreferrer">${safeName}</a></div>
                                        <div class="rating"><span class="allstardark"><span class="allstarlight" style="width:${pct}%;--width:${pct}%"></span></span><span class="rating_nums">${safeScore}</span></div>
                                        ${safeDesc}
                                    </div>
                                </div>`;
                            })
                            .join("");
                        html += `</div>`;
                    }
                    item.innerHTML = html;
                }
            })
            .catch(() => {});
    }
}

export default Douban;
