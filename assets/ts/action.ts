import { farallonHelper, normalizeBaseUrl } from "./utils";

interface farallonActionsOptions {
    singleSelector?: string;
    likeButtonSelctor?: string;
    articleSelector?: string;
    viewSelector?: string;
    actionDomain: string;
    text?: string;
}

class farallonActions extends farallonHelper {
    singleSelector: string = ".hArticle";
    likeButtonSelctor: string = ".like-btn";
    articleSelector: string = ".hBlock--item, .hCard--item";
    viewSelector: string = ".article--views";
    actionDomain: string;
    text: string = "";
    likeButton: HTMLElement | null = null;
    post_id: string = "";
    is_single: boolean = false;
    private likePending: boolean = false;

    constructor(config: farallonActionsOptions) {
        super();
        this.singleSelector = config.singleSelector ?? this.singleSelector;
        this.likeButtonSelctor =
            config.likeButtonSelctor ?? this.likeButtonSelctor;
        this.articleSelector = config.articleSelector ?? this.articleSelector;
        this.viewSelector = config.viewSelector ?? this.viewSelector;
        this.actionDomain = normalizeBaseUrl(config.actionDomain);
        this.text = config.text ?? this.text;

        if (!this.actionDomain) return;

        const postSingle = document.querySelector(
            this.singleSelector
        ) as HTMLElement | null;
        this.is_single = Boolean(postSingle);

        if (this.is_single && postSingle) {
            this.post_id = (postSingle.dataset.id ?? "").trim();
            if (!this.post_id) return;
            this.initArticleLike();
            this.initArticleView();
        } else {
            this.initArticlesView();
        }
    }

    initArticleView() {
        const viewEl = document.querySelector(
            this.viewSelector
        ) as HTMLElement | null;
        if (!this.post_id || !viewEl) return;

        fetch(
            `${this.actionDomain}post/${encodeURIComponent(this.post_id)}/view`,
            {
                method: "POST",
            }
        )
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data) => {
                if (data && data.views !== undefined) {
                    viewEl.textContent = `${data.views}${this.text}`;
                }
            })
            .catch(() => {});
    }

    initArticlesView() {
        const articles = Array.from(
            document.querySelectorAll<HTMLElement>(this.articleSelector)
        ).filter(
            (article) =>
                Boolean(article.dataset.id?.trim()) &&
                Boolean(article.querySelector(this.viewSelector))
        );

        if (articles.length === 0) return;

        const uniqueIds = Array.from(
            new Set(
                articles
                    .map((article) => article.dataset.id?.trim() ?? "")
                    .filter(Boolean)
            )
        );
        if (uniqueIds.length === 0) return;

        const params = new URLSearchParams({
            post_ids: uniqueIds.join(","),
        });

        fetch(`${this.actionDomain}post/views?${params.toString()}`)
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data) => {
                const results = Array.isArray(data?.results)
                    ? data.results
                    : [];
                const viewsMap = new Map<string, number>();
                results.forEach((item: { post_id?: unknown; views?: unknown }) => {
                    if (item && item.post_id !== undefined) {
                        viewsMap.set(
                            String(item.post_id),
                            Number(item.views) || 0
                        );
                    }
                });

                articles.forEach((article) => {
                    const viewEl = article.querySelector<HTMLElement>(
                        this.viewSelector
                    );
                    const id = article.dataset.id?.trim() ?? "";
                    if (!viewEl || !id) return;
                    const count = viewsMap.get(id) ?? 0;
                    viewEl.textContent = `${count}${this.text}`;
                });
            })
            .catch(() => {});
    }

    initArticleLike() {
        this.likeButton = document.querySelector<HTMLElement>(
            this.likeButtonSelctor
        );
        if (!this.likeButton || !this.post_id) return;

        fetch(
            `${this.actionDomain}post/${encodeURIComponent(this.post_id)}/like`
        )
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data) => {
                const countEl =
                    this.likeButton?.querySelector<HTMLElement>(".count");
                if (countEl && data && data.likes !== undefined) {
                    countEl.textContent = String(data.likes);
                }
            })
            .catch(() => {});

        this.likeButton.addEventListener("click", () => {
            this.handleLike();
        });
        if (this.getCookie("like_" + this.post_id)) {
            this.likeButton.classList.add("is-active");
            this.likeButton.setAttribute("aria-pressed", "true");
        }
    }

    handleLike() {
        const i18n = window.heraI18n?.action;
        if (this.getCookie("like_" + this.post_id)) {
            return this.showNotice(
                i18n?.alreadyLiked || "You have already liked this post"
            );
        }
        if (!this.likeButton || this.likePending || !this.post_id) return;

        this.likePending = true;
        const url = `${this.actionDomain}post/${encodeURIComponent(
            this.post_id
        )}/like`;
        fetch(url, {
            method: "POST",
        })
            .then((res) => {
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                return res.json();
            })
            .then((data) => {
                this.showNotice(i18n?.likedSuccess || "Thanks for your like");
                const countEl =
                    this.likeButton?.querySelector<HTMLElement>(".count");
                if (countEl && data && data.likes !== undefined) {
                    countEl.textContent = String(data.likes);
                }
                this.setCookie("like_" + this.post_id, "1", 1);
                this.likeButton?.classList.add("is-active");
                this.likeButton?.setAttribute("aria-pressed", "true");
            })
            .catch(() => {
                this.showNotice(
                    window.heraI18n?.comment?.error ||
                        "Request failed, please try again later",
                    "error"
                );
            })
            .finally(() => {
                this.likePending = false;
            });
    }
}

export default farallonActions;
