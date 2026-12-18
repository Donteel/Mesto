// One look for every email the site sends: site palette "sky", logo on top,
// white rounded card, one main button. Email clients ignore SVG, web fonts and
// most CSS, so everything is inline styles on tables, and the logo is a PNG
// served from /email/.

export type EmailLocale = "ru" | "he";

export const emailInk = "#283e50";
export const emailPrimary = "#376b94";
export const emailSoft = "#f3f8fc";
export const emailFont = `'Segoe UI',Arial,Helvetica,sans-serif`;

export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

const align = (locale: EmailLocale) => (locale === "he" ? "right" : "left");
const dir = (locale: EmailLocale) => (locale === "he" ? "rtl" : "ltr");

/** A body paragraph. `text` is plain text and gets escaped. */
export function emailParagraph(text: string, last = false) {
  return `<p style="margin:0 0 ${last ? 0 : 16}px;font:16px/1.6 ${emailFont};color:${emailInk}">${escapeHtml(text)}</p>`;
}

/** A soft highlighted box, e.g. the question title or who wrote. */
export function emailHighlight(
  locale: EmailLocale,
  text: string,
  options: { label?: string; initial?: string } = {},
) {
  const label = options.label
    ? `<p style="margin:0 0 4px;font:13px/1.4 ${emailFont};color:#6b8094">${escapeHtml(options.label)}</p>`
    : "";
  const content = `${label}<p style="margin:0;font:600 17px/1.45 ${emailFont};color:${emailInk}">${escapeHtml(text)}</p>`;
  const avatar = options.initial
    ? `<td width="56" valign="middle" style="padding:0"><div style="width:44px;height:44px;border-radius:22px;background:${emailPrimary};color:#ffffff;font:600 19px/44px ${emailFont};text-align:center">${escapeHtml(options.initial)}</div></td>`
    : "";
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${emailSoft};border-radius:16px;margin:0 0 20px"><tr><td style="padding:18px 20px"><table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="${dir(locale)}"><tr>${avatar}<td valign="middle" style="padding:0;text-align:${align(locale)}">${content}</td></tr></table></td></tr></table>`;
}

/** A numbered list inside a soft box. */
export function emailSteps(
  locale: EmailLocale,
  title: string,
  steps: readonly string[],
) {
  const rows = steps
    .map(
      (step, index) =>
        `<tr><td width="36" valign="top" style="padding:0 0 12px"><div style="width:26px;height:26px;border-radius:13px;background:#e4eff7;color:${emailPrimary};font:600 14px/26px ${emailFont};text-align:center">${index + 1}</div></td><td valign="top" style="padding:3px 0 12px;font:15px/1.45 ${emailFont};color:${emailInk};text-align:${align(locale)}">${escapeHtml(step)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${emailSoft};border-radius:16px"><tr><td style="padding:20px 20px 8px"><p style="margin:0 0 14px;font:600 15px/1.4 ${emailFont};color:${emailInk};text-align:${align(locale)}">${escapeHtml(title)}</p><table role="presentation" cellpadding="0" cellspacing="0" border="0" dir="${dir(locale)}">${rows}</table></td></tr></table>`;
}

/** Big numbers: the first one wide, the rest side by side underneath. */
export function emailStats(
  locale: EmailLocale,
  items: readonly { value: number; label: string; delta?: string | null }[],
) {
  const a = align(locale);
  const delta = (text?: string | null, size = 13) =>
    text
      ? `<p style="margin:2px 0 0;font:600 ${size}px/1.4 ${emailFont};color:#2f7a4f">${escapeHtml(text)}</p>`
      : "";
  const [main, ...rest] = items;
  const wide = main
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#e4eff7;border-radius:16px;margin:0 0 8px"><tr><td style="padding:16px 18px;text-align:${a}"><p style="margin:0;font:700 36px/1.1 ${emailFont};color:${emailInk}">${main.value}</p><p style="margin:2px 0 0;font:14px/1.4 ${emailFont};color:#6b8094">${escapeHtml(main.label)}</p>${delta(main.delta)}</td></tr></table>`
    : "";
  const cells = rest
    .map(
      (item, index) =>
        `<td width="${Math.floor(100 / rest.length)}%" valign="top" style="padding:0;${index ? (locale === "he" ? "padding-right:8px;" : "padding-left:8px;") : ""}"><div style="background:${emailSoft};border-radius:14px;padding:12px;text-align:${a}"><p style="margin:0;font:700 26px/1.1 ${emailFont};color:${emailInk}">${item.value}</p><p style="margin:2px 0 0;font:13px/1.35 ${emailFont};color:#6b8094">${escapeHtml(item.label)}</p>${delta(item.delta, 12)}</div></td>`,
    )
    .join("");
  const row = rest.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${dir(locale)}"><tr>${cells}</tr></table>`
    : "";
  return `<div style="margin:0 0 20px">${wide}${row}</div>`;
}

/** Small grey note under the main content. */
export function emailNote(text: string) {
  return `<p style="margin:20px 0 0;font:14px/1.55 ${emailFont};color:#6b8094">${escapeHtml(text)}</p>`;
}

export type EmailLayout = {
  locale: EmailLocale;
  siteUrl: string;
  subject: string;
  preheader: string;
  title: string;
  /** Ready HTML built only from the helpers above (they escape their text). */
  body: string;
  button: { label: string; url: string };
};

export function renderEmailLayout(layout: EmailLayout) {
  const { locale } = layout;
  const e = escapeHtml;
  const site = new URL(layout.siteUrl);
  const home = new URL(`/${locale}`, site).href;
  const logo = new URL("/email/mesto-logo.png", site).href;
  const a = align(locale);
  const d = dir(locale);
  return `<!doctype html><html lang="${locale}" dir="${d}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${e(layout.subject)}</title></head><body style="margin:0;padding:0;background:${emailSoft};-webkit-text-size-adjust:100%"><div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(layout.preheader)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${emailSoft}"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" dir="${d}" style="max-width:560px"><tr><td style="padding:0 8px 20px;text-align:${a}"><a href="${e(home)}" style="text-decoration:none"><img src="${e(logo)}" width="120" height="32" alt="mesto." style="display:inline-block;border:0;width:120px;height:32px"></a></td></tr><tr><td style="background:#ffffff;border:1px solid #d4e2ed;border-radius:20px;padding:32px 28px;text-align:${a}"><h1 style="margin:0 0 20px;font:600 26px/1.2 ${emailFont};letter-spacing:-0.02em;color:${emailInk}">${e(layout.title)}</h1>${layout.body}<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 0"><tr><td style="border-radius:12px;background:${emailPrimary}"><a href="${e(layout.button.url)}" style="display:inline-block;padding:14px 28px;font:600 16px/1.2 ${emailFont};color:#ffffff;text-decoration:none;border-radius:12px">${e(layout.button.label)}</a></td></tr></table></td></tr><tr><td style="padding:20px 8px 0;text-align:center;font:13px/1.5 ${emailFont};color:#6b8094"><a href="${e(home)}" style="color:#6b8094;text-decoration:none">${e(site.host)}</a></td></tr></table></td></tr></table></body></html>`;
}
