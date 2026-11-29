import type {
  SocialPostDraft,
  UkQuarterReport,
  UkSocialBrief,
} from "./uk-quarter-stats";

import {
  formatChartDisclaimerLine,
  formatCompactGBP,
  formatCount,
} from "./uk-quarter-stats";

const escapeHtml = (value: string): string => {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
};

export const buildPreviewHtml = (
  report: UkQuarterReport,
  posts: SocialPostDraft[],
  brief: UkSocialBrief,
  includeImages: boolean,
): string => {
  const { year, quarter, monthsLabel, macro, footerMeta } = report;
  const briefJson = JSON.stringify(brief, null, 2);
  const disclaimerLine = formatChartDisclaimerLine(footerMeta);

  const postCardsHtml = posts
    .map((post, idx) => {
      const postTextId = `post-text-${idx}`;
      const altTextId = `alt-text-${idx}`;
      const escapedFile = escapeHtml(post.imageFile);
      const imageSection = includeImages
        ? `
          <div class="media-wrap">
            <a href="./${escapedFile}" target="_blank" rel="noopener noreferrer" title="Open full-resolution PNG">
              <img src="./${escapedFile}" alt="${escapeHtml(post.altText)}" loading="lazy" />
            </a>
            <div class="media-bar">
              <span class="file-tag">${escapedFile}</span>
              <a class="text-link" href="./${escapedFile}" target="_blank" rel="noopener noreferrer">Open full PNG</a>
            </div>
          </div>`
        : `<div class="no-image-note">Images skipped (--no-images): ${escapedFile}</div>`;

      return `
        <article class="post-section">
          <header class="post-header">
            <div class="post-title-group">
              <span class="step-badge">${idx + 1} / ${posts.length}</span>
              <h2>${escapeHtml(post.title)}</h2>
            </div>
            <div class="post-actions">
              <span class="char-pill">${post.xCharCount}/280 X chars</span>
              <button type="button" class="copy-btn" data-copy-target="${postTextId}">Copy post</button>
            </div>
          </header>

          <pre id="${postTextId}" class="post-body">${escapeHtml(post.text)}</pre>

          ${imageSection}

          <div class="alt-row">
            <div class="alt-header">
              <span>Image alt text</span>
              <button type="button" class="copy-btn copy-btn-secondary" data-copy-target="${altTextId}">Copy alt text</button>
            </div>
            <p id="${altTextId}" class="alt-text">${escapeHtml(post.altText)}</p>
          </div>
        </article>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>UK Social Preview: Q${quarter} ${year} (${escapeHtml(monthsLabel)})</title>
  <style>
    :root {
      color-scheme: light;
      --bg: #ffffff;
      --subtle: #f4f4f5;
      --border: #e4e4e7;
      --text: #18181b;
      --muted: #52525b;
      --accent: #4338ca;
      --accent-soft: #eef2ff;
      --positive: #15803d;
      --positive-bg: #ecfdf5;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background: var(--bg);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      line-height: 1.5;
    }
    .container {
      max-width: 960px;
      margin: 0 auto;
      padding: 28px 24px 64px;
    }
    .accent-rule {
      width: 52px;
      height: 4px;
      background: var(--accent);
      margin-bottom: 12px;
    }
    .page-header {
      padding-bottom: 20px;
      border-bottom: 1px solid var(--border);
      margin-bottom: 24px;
    }
    .kicker {
      font-size: 13px;
      font-weight: 600;
      color: var(--accent);
      margin-bottom: 6px;
    }
    h1 {
      margin: 0 0 6px;
      font-size: 26px;
      font-weight: 600;
      line-height: 1.2;
      letter-spacing: -0.015em;
    }
    .subtitle {
      margin: 0 0 16px;
      color: var(--muted);
      font-size: 14px;
    }
    .kpi-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
      padding: 12px 0;
      border-top: 1px solid var(--border);
      border-bottom: 1px solid var(--border);
      margin-bottom: 14px;
    }
    .kpi {
      min-width: 120px;
    }
    .kpi-label {
      font-size: 12px;
      font-weight: 500;
      color: var(--muted);
    }
    .kpi-value {
      font-size: 20px;
      font-weight: 600;
      margin-top: 2px;
    }
    .resource-links {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      align-items: center;
      font-size: 13px;
    }
    .text-link {
      color: var(--accent);
      font-weight: 600;
      text-decoration: none;
    }
    .text-link:hover { text-decoration: underline; }
    .disclaimer-meta {
      margin-top: 10px;
      font-size: 12px;
      color: var(--muted);
    }
    .thread {
      display: flex;
      flex-direction: column;
      gap: 32px;
    }
    .post-section {
      padding-bottom: 28px;
      border-bottom: 1px solid var(--border);
    }
    .post-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 12px;
    }
    .post-title-group {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .step-badge {
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 12px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 4px;
    }
    h2 {
      margin: 0;
      font-size: 17px;
      font-weight: 600;
    }
    .post-actions {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .char-pill {
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
    }
    .copy-btn {
      appearance: none;
      border: 1px solid var(--accent);
      background: var(--accent);
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      padding: 5px 12px;
      border-radius: 6px;
      cursor: pointer;
    }
    .copy-btn:hover { opacity: 0.92; }
    .copy-btn.copied {
      background: var(--positive);
      border-color: var(--positive);
    }
    .copy-btn-secondary {
      background: var(--bg);
      color: var(--text);
      border-color: var(--border);
    }
    .copy-btn-secondary.copied {
      background: var(--positive-bg);
      color: var(--positive);
      border-color: var(--positive);
    }
    .post-body {
      margin: 0 0 14px;
      white-space: pre-wrap;
      font-family: inherit;
      font-size: 15px;
      background: var(--subtle);
      border-left: 3px solid var(--accent);
      padding: 12px 16px;
    }
    .media-wrap {
      border: 1px solid var(--border);
      border-radius: 4px;
      overflow: hidden;
      margin-bottom: 12px;
    }
    .media-wrap img {
      display: block;
      width: 100%;
      height: auto;
    }
    .media-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background: var(--subtle);
      border-top: 1px solid var(--border);
      font-size: 12px;
    }
    .file-tag {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      color: var(--muted);
    }
    .no-image-note {
      padding: 10px 12px;
      background: var(--subtle);
      color: var(--muted);
      font-size: 13px;
      margin-bottom: 12px;
    }
    .alt-row {
      padding-top: 4px;
    }
    .alt-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 12px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 4px;
    }
    .alt-text {
      margin: 0;
      font-size: 13px;
      color: var(--muted);
    }
    details.brief-section {
      margin-top: 24px;
    }
    details.brief-section summary {
      cursor: pointer;
      font-weight: 600;
      font-size: 14px;
    }
    .brief-json {
      margin: 12px 0 0;
      padding: 14px;
      border-radius: 4px;
      background: #18181b;
      color: #e4e4e7;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 12px;
      overflow-x: auto;
    }
  </style>
</head>
<body>
  <main class="container">
    <section class="page-header">
      <div class="accent-rule"></div>
      <div class="kicker">United Kingdom · Q${quarter} ${year} social release pack</div>
      <h1>UK political donations thread &amp; charts: Q${quarter} ${year}</h1>
      <p class="subtitle">${escapeHtml(monthsLabel)} ${year} · Generated for DonationWatch social channels</p>

      <div class="kpi-strip">
        <div class="kpi">
          <div class="kpi-label">Total accepted</div>
          <div class="kpi-value">${escapeHtml(formatCompactGBP(macro.totalSum))}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Private</div>
          <div class="kpi-value">${escapeHtml(formatCompactGBP(macro.privateSum))}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Public funds</div>
          <div class="kpi-value">${escapeHtml(formatCompactGBP(macro.publicSum))}</div>
        </div>
        <div class="kpi">
          <div class="kpi-label">Donations / parties</div>
          <div class="kpi-value">${escapeHtml(formatCount(macro.totalCount))} / ${macro.partyCount}</div>
        </div>
      </div>

      <div class="resource-links">
        <a class="text-link" href="./posts.md" target="_blank" rel="noopener noreferrer">posts.md</a>
        <a class="text-link" href="./brief.json" target="_blank" rel="noopener noreferrer">brief.json</a>
        <a class="text-link" href="${escapeHtml(report.deepLinkUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(report.deepLinkPath)}</a>
      </div>
      <div class="disclaimer-meta">
        ${escapeHtml(footerMeta.buildLine)} · ${escapeHtml(disclaimerLine)}
      </div>
    </section>

    <section class="thread">
      ${postCardsHtml}
    </section>

    <details class="brief-section">
      <summary>Structured fact sheet (brief.json)</summary>
      <pre class="brief-json">${escapeHtml(briefJson)}</pre>
    </details>
  </main>

  <script>
    (function () {
      function copyText(text) {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          return navigator.clipboard.writeText(text);
        }
        return new Promise(function (resolve, reject) {
          try {
            var ta = document.createElement("textarea");
            ta.value = text;
            ta.style.position = "fixed";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
            resolve();
          } catch (err) {
            reject(err);
          }
        });
      }

      document.querySelectorAll("[data-copy-target]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-copy-target");
          var target = id ? document.getElementById(id) : null;
          if (!target) return;
          var original = btn.textContent;
          copyText(target.textContent || "").then(function () {
            btn.textContent = "Copied";
            btn.classList.add("copied");
            setTimeout(function () {
              btn.textContent = original;
              btn.classList.remove("copied");
            }, 1500);
          });
        });
      });
    })();
  </script>
</body>
</html>
`;
};
