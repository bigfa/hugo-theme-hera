import {
    escapeHtml,
    farallonHelper,
    normalizeBaseUrl,
    sanitizeUrl,
} from "./utils";

interface farallonCommentOptions {
    actionDomain: string;
    postSelector?: string;
}

type Comment = {
    comment_ID?: string | number;
    comment_id?: string | number;
    comment_author: string;
    comment_author_url?: string;
    comment_date: string;
    comment_content: string;
    comment_parent?: string | number;
    avatar?: string;
    children?: Comment[];
};

export class farallonComment extends farallonHelper {
    loading: boolean = false;
    post_id: string = "";
    total: number = 0;
    total_paged: number = 1;
    paged: number = 1;
    actionDomain: string = "";
    postSelector: string;
    private areaEl: HTMLElement | null = null;

    constructor(config: farallonCommentOptions) {
        super();
        this.postSelector = config.postSelector || ".hComment--area";
        this.areaEl = document.querySelector<HTMLElement>(this.postSelector);
        if (!this.areaEl) return;

        this.actionDomain = normalizeBaseUrl(config.actionDomain);
        this.post_id = (this.areaEl.dataset.id ?? "").trim();
        if (!this.actionDomain || !this.post_id) return;

        this.bindReplyDelegation();
        this.fetchComments();
        this.init();
    }

    private getCommentId(item: Comment): string {
        return String(item.comment_ID ?? item.comment_id ?? "");
    }

    private bindReplyDelegation() {
        const listEl = this.areaEl?.querySelector(".hComment--list");
        listEl?.addEventListener("click", (event) => {
            const target = (event.target as HTMLElement | null)?.closest<HTMLButtonElement>(
                ".comment-reply-link"
            );
            if (!target) return;
            const commentId = target.dataset.commentId;
            if (!commentId) return;
            const addCommentApi = (window as unknown as {
                addComment?: {
                    moveForm?: (
                        commId: string,
                        parentId: string,
                        respondId: string,
                        postId: string
                    ) => boolean;
                };
            }).addComment;
            addCommentApi?.moveForm?.(
                `comment-${commentId}`,
                commentId,
                "respond",
                this.post_id
            );
        });
    }

    renderComment(
        item: Comment,
        children: string = "",
        reply: boolean = true
    ): string {
        const commentId = this.getCommentId(item);
        const safeId = escapeHtml(commentId);
        const safeAuthor = escapeHtml(item.comment_author);
        const safeAuthorUrl = sanitizeUrl(item.comment_author_url);
        const safeAvatar = sanitizeUrl(item.avatar);
        const safeDate = escapeHtml(item.comment_date);
        const safeContent = escapeHtml(item.comment_content).replace(
            /\r?\n/g,
            "<br>"
        );
        const replyLabel = escapeHtml(
            window.heraI18n?.comment?.reply || "Reply"
        );

        const authorHtml = safeAuthorUrl
            ? `<a href="${escapeHtml(
                  safeAuthorUrl
              )}" target="_blank" rel="external nofollow noopener noreferrer">${safeAuthor}</a>`
            : `<span>${safeAuthor}</span>`;

        const replyHtml = reply
            ? `<button type="button" class="comment-reply-link u-cursorPointer" data-comment-id="${safeId}" aria-label="${replyLabel}" title="${replyLabel}"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><g><path d="M12 3.786c-4.556 0-8.25 3.694-8.25 8.25s3.694 8.25 8.25 8.25c1.595 0 3.081-.451 4.341-1.233l1.054 1.7c-1.568.972-3.418 1.534-5.395 1.534-5.661 0-10.25-4.589-10.25-10.25S6.339 1.786 12 1.786s10.25 4.589 10.25 10.25c0 .901-.21 1.77-.452 2.477-.592 1.731-2.343 2.477-3.917 2.334-1.242-.113-2.307-.74-3.013-1.647-.961 1.253-2.45 2.011-4.092 1.78-2.581-.363-4.127-2.971-3.76-5.578.366-2.606 2.571-4.688 5.152-4.325 1.019.143 1.877.637 2.519 1.342l1.803.258-.507 3.549c-.187 1.31.761 2.509 2.079 2.629.915.083 1.627-.356 1.843-.99.2-.585.345-1.224.345-1.83 0-4.556-3.694-8.25-8.25-8.25zm-.111 5.274c-1.247-.175-2.645.854-2.893 2.623-.249 1.769.811 3.143 2.058 3.319 1.247.175 2.645-.854 2.893-2.623.249-1.769-.811-3.144-2.058-3.319z"></path></g></svg></button>`
            : "";

        const avatarHtml = safeAvatar
            ? `<img src="${escapeHtml(
                  safeAvatar
              )}" class="avatar" alt="${safeAuthor}" width="42" height="42" loading="lazy" />`
            : "";

        return `<li class="comment parent hComment--item" itemtype="http://schema.org/Comment" data-id="${safeId}" itemscope="" itemprop="comment" id="comment-${safeId}">
            <div class="hComment--body">
                <div class="hComment--header">
                    <div class="hComment--avatar">${avatarHtml}</div>
                    <div class="hComment--meta">
                        ${authorHtml}${replyHtml}
                        <time class="hComment--time" itemprop="datePublished" datetime="${safeDate}">${safeDate}</time>
                    </div>
                </div>
                <div class="hComment--content" itemprop="description">${safeContent}</div>
            </div>
            ${children}
        </li>`;
    }

    async fetchComments() {
        const params = new URLSearchParams({
            paged: String(this.paged),
            post_id: this.post_id,
        });

        try {
            const res = await fetch(
                `${this.actionDomain}comment/list?${params.toString()}`
            );
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();

            const comments: Comment[] = Array.isArray(data?.results)
                ? data.results
                : [];
            this.total = Number(data?.total) || 0;
            this.total_paged = Number(data?.total_paged) || 1;

            const navEl = this.areaEl?.querySelector(".commentnav");
            if (this.total_paged > 1) {
                this.renderNav();
            } else if (navEl) {
                navEl.innerHTML = "";
            }

            const countEl = this.areaEl?.querySelector(
                ".hComment--heroTitle .count"
            );
            if (countEl) {
                countEl.textContent = String(this.total);
            }

            const listEl = this.areaEl?.querySelector(".hComment--list");
            if (!listEl) return;

            if (this.total === 0 || comments.length === 0) {
                listEl.innerHTML = `<div class="hComment--placeholder">${escapeHtml(
                    window.noComment || ""
                )}</div>`;
                return;
            }

            const html = comments
                .map((item) => {
                    let children = "";
                    if (Array.isArray(item.children) && item.children.length) {
                        children = `<ol class="children">${item.children
                            .map((child) => this.renderComment(child))
                            .join("")}</ol>`;
                    }
                    return this.renderComment(item, children);
                })
                .join("");
            listEl.innerHTML = html;
        } catch {
            // Silently ignore comment backend unavailability
        }
    }

    renderNav() {
        const navEl = this.areaEl?.querySelector(".commentnav");
        if (!navEl) return;

        const nextDisabled = this.paged <= 1;
        const preDisabled = this.paged >= this.total_paged;
        const olderText = escapeHtml(
            window.heraI18n?.comment?.older || "Older Comments"
        );
        const newerText = escapeHtml(
            window.heraI18n?.comment?.newer || "Newer Comments"
        );

        navEl.innerHTML = `<button type="button" class="cnav-item${
            preDisabled ? " disabled" : ""
        }" data-action="pre"${preDisabled ? " disabled" : ""}>
            <svg class="svgIcon" width="21" height="21" viewBox="0 0 21 21" aria-hidden="true">
                <path d="M13.402 16.957l-6.478-6.479L13.402 4l.799.71-5.768 5.768 5.768 5.77z" fill-rule="evenodd"></path>
            </svg> ${olderText}
        </button><span class="chartPage-verticalDivider"></span><button type="button" class="cnav-item${
            nextDisabled ? " disabled" : ""
        }" data-action="next"${nextDisabled ? " disabled" : ""}>${newerText}
            <svg class="svgIcon" width="21" height="21" viewBox="0 0 21 21" aria-hidden="true">
                <path d="M8.3 4.2l6.4 6.3-6.4 6.3-.8-.8 5.5-5.5L7.5 5" fill-rule="evenodd"></path>
            </svg>
        </button>`;

        navEl.querySelectorAll<HTMLButtonElement>(".cnav-item").forEach((item) => {
            item.addEventListener("click", () => {
                if (item.disabled || item.classList.contains("disabled")) return;
                const action = item.dataset.action;
                if (action === "pre") {
                    this.paged += 1;
                } else {
                    this.paged -= 1;
                }
                this.fetchComments();
            });
        });
    }

    private init() {
        const form = this.areaEl?.querySelector<HTMLFormElement>(".comment-form");
        if (!form) return;

        const authorInput = form.querySelector<HTMLInputElement>("#author");
        const emailInput = form.querySelector<HTMLInputElement>("#email");
        const urlInput = form.querySelector<HTMLInputElement>("#url");
        const commentInput = form.querySelector<HTMLTextAreaElement>("#comment");
        const parentInput =
            form.querySelector<HTMLInputElement>("#comment_parent");

        const savedAuthor = this.getCookie("comment_author");
        if (savedAuthor && authorInput) authorInput.value = savedAuthor;

        const savedEmail = this.getCookie("comment_author_email");
        if (savedEmail && emailInput) emailInput.value = savedEmail;

        const savedUrl = this.getCookie("comment_author_url");
        if (savedUrl && urlInput) urlInput.value = savedUrl;

        form.addEventListener("submit", (e) => {
            e.preventDefault();
            if (this.loading) return;

            const i18n = window.heraI18n?.comment;
            const authorVal = authorInput?.value.trim() ?? "";
            const emailVal = emailInput?.value.trim() ?? "";
            const commentVal = commentInput?.value.trim() ?? "";
            if (!authorVal || !emailVal || !commentVal) {
                this.showNotice(
                    i18n?.validationError ||
                        "Please fill in all required fields",
                    "error"
                );
                return;
            }

            const formData = new FormData(form);
            const formDataObj: Record<string, FormDataEntryValue> = {};
            formData.forEach((value, key) => {
                formDataObj[key] = value;
            });
            formDataObj["post_id"] = this.post_id;

            const rawParent = (parentInput?.value ?? "").trim();
            const effectiveParent =
                rawParent && rawParent !== "0" ? rawParent : "";
            formDataObj["comment_parent"] = effectiveParent;

            this.loading = true;
            fetch(`${this.actionDomain}comment/insert`, {
                method: "POST",
                body: JSON.stringify(formDataObj),
                headers: {
                    "Content-Type": "application/json",
                },
            })
                .then((res) => {
                    if (!res.ok) throw new Error(`HTTP ${res.status}`);
                    return res.json();
                })
                .then((data) => {
                    if (data.status != 200) {
                        this.showNotice(
                            data.err || i18n?.error || "Failed to post comment",
                            "error"
                        );
                        return;
                    }

                    const cancelLink = document.getElementById(
                        "cancel-comment-reply-link"
                    );
                    const respondEl = document.getElementById("respond");
                    const tempDiv = document.getElementById("wp-temp-form-div");
                    const comment: Comment = data.data;
                    const html = this.renderComment(comment, "", false);

                    if (cancelLink) {
                        cancelLink.style.display = "none";
                        cancelLink.onclick = null;
                    }
                    if (parentInput) {
                        parentInput.value = "";
                    }
                    if (tempDiv && respondEl && tempDiv.parentNode) {
                        tempDiv.parentNode.insertBefore(respondEl, tempDiv);
                        tempDiv.parentNode.removeChild(tempDiv);
                    }

                    document
                        .querySelector(".comment-body__fresh")
                        ?.classList.remove("comment-body__fresh");
                    if (commentInput) commentInput.value = "";

                    if (effectiveParent) {
                        const parentItem = document.getElementById(
                            `comment-${effectiveParent}`
                        );
                        if (parentItem) {
                            let childrenList = Array.from(
                                parentItem.children
                            ).find(
                                (el) =>
                                    el.tagName === "OL" &&
                                    el.classList.contains("children")
                            );
                            if (childrenList) {
                                childrenList.insertAdjacentHTML(
                                    "beforeend",
                                    html
                                );
                            } else {
                                parentItem.insertAdjacentHTML(
                                    "beforeend",
                                    `<ol class="children">${html}</ol>`
                                );
                            }
                        } else {
                            this.areaEl
                                ?.querySelector(".hComment--list")
                                ?.insertAdjacentHTML("beforeend", html);
                        }
                    } else {
                        this.areaEl
                            ?.querySelector(".hComment--placeholder")
                            ?.remove();
                        this.areaEl
                            ?.querySelector(".hComment--list")
                            ?.insertAdjacentHTML("beforeend", html);
                    }

                    this.total += 1;
                    const countEl = this.areaEl?.querySelector(
                        ".hComment--heroTitle .count"
                    );
                    if (countEl) {
                        countEl.textContent = String(this.total);
                    }

                    const newId = this.getCommentId(comment);
                    if (newId) {
                        const newComment = document.getElementById(
                            `comment-${newId}`
                        );
                        newComment?.scrollIntoView({ behavior: "smooth" });
                    }

                    if (authorInput) {
                        this.setCookie("comment_author", authorInput.value, 1);
                    }
                    if (emailInput) {
                        this.setCookie(
                            "comment_author_email",
                            emailInput.value,
                            1
                        );
                    }
                    if (urlInput) {
                        this.setCookie("comment_author_url", urlInput.value, 1);
                    }

                    this.showNotice(
                        i18n?.success || "Comment submitted successfully"
                    );
                })
                .catch(() => {
                    this.showNotice(
                        i18n?.error || "Failed to post comment",
                        "error"
                    );
                })
                .finally(() => {
                    this.loading = false;
                });
        });
    }
}
