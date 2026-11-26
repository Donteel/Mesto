import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import type { Locale } from "@/i18n/config";
import { initials } from "@/features/catalog/presentation";

// Link preview card for a public profile (Open Graph / Twitter, 1200x630):
// the cover fills the background, the avatar sits above a white card with the
// name, category and service area. Without a cover the site's blue background
// with the Tel Aviv drawing is used; without an avatar, initials.

export const profileCardSize = { width: 1200, height: 630 };

export type ProfileCardData = {
  locale: Locale;
  name: string;
  category?: string | null;
  area?: string | null;
  cover?: Buffer | null;
  avatar?: Buffer | null;
};

const ogDir = join(process.cwd(), "public");

let fontCache: Promise<
  { name: string; data: Buffer; weight: 400 | 500 | 700 }[]
> | null = null;

export function profileCardFonts() {
  fontCache ??= Promise.all(
    ([400, 500, 700] as const).flatMap((weight) =>
      ["latin", "cyrillic", "hebrew"].map(async (subset) => ({
        // Satori matches weight per family, so each subset is its own family.
        name: `Rubik-${subset}`,
        weight,
        data: await readFile(
          join(ogDir, "fonts/og", `rubik-${subset}-${weight}-normal.woff`),
        ),
      })),
    ),
  );
  return fontCache;
}

let backgroundCache: Promise<string> | null = null;
function fallbackBackground() {
  backgroundCache ??= readFile(join(ogDir, "og/profile-background.jpg")).then(
    (data) => `data:image/jpeg;base64,${data.toString("base64")}`,
  );
  return backgroundCache;
}

// Satori cannot decode WebP, so stored images are converted here.
async function coverDataUrl(image: Buffer) {
  const data = await sharp(image)
    .resize(1200, 630, { fit: "cover" })
    .jpeg({ quality: 82 })
    .toBuffer();
  return `data:image/jpeg;base64,${data.toString("base64")}`;
}
async function avatarDataUrl(image: Buffer) {
  const data = await sharp(image)
    .resize(360, 360, { fit: "cover" })
    .png()
    .toBuffer();
  return `data:image/png;base64,${data.toString("base64")}`;
}

const ink = "#22384a";
const primary = "#376b94";

function Mark({ size }: { size: number }) {
  return (
    <svg width={size * 1.5} height={size} viewBox="0 0 96 64">
      <path
        fill="#1f2f3d"
        d="M49 8a29 29 0 0 1 45 24v27a1 1 0 0 1-1 1H77a1 1 0 0 1-1-1V32a11 11 0 0 0-16-9A33 33 0 0 0 49 8Z"
      />
      <path
        fill="#1f2f3d"
        d="M2 59V31a29 29 0 0 1 58 0v28a1 1 0 0 1-1 1H43a1 1 0 0 1-1-1V31a11 11 0 0 0-22 0v28a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1Z"
      />
    </svg>
  );
}

function Pin() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
      <path
        d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"
        fill={primary}
      />
      <circle cx="12" cy="9.5" r="2.6" fill="#ffffff" />
    </svg>
  );
}

function clip(text: string, max: number) {
  const chars = [...text.trim()];
  return chars.length > max ? `${chars.slice(0, max - 1).join("")}…` : text;
}

// Satori lays text out left to right only. For a line that starts in Hebrew,
// reorder it visually: runs of Latin letters and digits keep their order,
// everything else is reversed and brackets are mirrored. Lines are kept to a
// single line, so wrapping never splits a reordered run.
const hebrew = /\p{Script=Hebrew}/u;
const firstStrong = /[\p{Script=Hebrew}\p{Script=Latin}\p{Script=Cyrillic}]/u;
const ltrRun =
  /[+\p{Script=Latin}\p{Script=Cyrillic}\p{N}][\p{Script=Latin}\p{Script=Cyrillic}\p{N}.\-'’+]*(?:\s+[\p{Script=Latin}\p{Script=Cyrillic}\p{N}][\p{Script=Latin}\p{Script=Cyrillic}\p{N}.\-'’+]*)*|[\s\S]/gu;
const mirror: Record<string, string> = {
  "(": ")",
  ")": "(",
  "[": "]",
  "]": "[",
  "«": "»",
  "»": "«",
};
export function visualText(text: string) {
  const strong = text.match(firstStrong)?.[0];
  if (!strong || !hebrew.test(strong)) return text;
  return (text.match(ltrRun) ?? [])
    .reverse()
    .map((token) => mirror[token] ?? token)
    .join("");
}

function line(text: string, max: number) {
  return visualText(clip(text, max));
}

export async function profileCardElement(card: ProfileCardData) {
  const rtl = card.locale === "he";
  const name = line(card.name, 32);
  const nameSize = [...name].length > 24 ? 40 : [...name].length > 16 ? 48 : 58;
  const background = card.cover
    ? await coverDataUrl(card.cover).catch(() => fallbackBackground())
    : await fallbackBackground();
  const avatar = card.avatar
    ? await avatarDataUrl(card.avatar).catch(() => null)
    : null;
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        fontFamily: "Rubik-latin, Rubik-cyrillic, Rubik-hebrew",
        color: ink,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={background}
        width={1200}
        height={630}
        alt=""
        style={{ position: "absolute", inset: 0, objectFit: "cover" }}
      />
      {card.cover && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: "rgba(20,40,60,0.18)",
          }}
        />
      )}
      <div
        style={{
          position: "absolute",
          left: 220,
          top: 185,
          width: 760,
          minHeight: 300,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "96px 48px 40px",
          borderRadius: 32,
          background: "rgba(255,255,255,0.96)",
          boxShadow: "0 30px 70px -20px rgba(15,30,45,0.5)",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: nameSize,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            lineHeight: 1.1,
            whiteSpace: "nowrap",
          }}
        >
          {name}
        </div>
        {card.category && (
          <div
            style={{
              display: "flex",
              marginTop: 10,
              fontSize: 27,
              color: "#3d5568",
              whiteSpace: "nowrap",
            }}
          >
            {line(card.category, 44)}
          </div>
        )}
        <div
          style={{
            display: "flex",
            flexDirection: rtl ? "row-reverse" : "row",
            alignItems: "center",
            gap: 22,
            marginTop: 22,
          }}
        >
          {card.area && (
            <div
              style={{
                display: "flex",
                flexDirection: rtl ? "row-reverse" : "row",
                alignItems: "center",
                gap: 6,
                padding: "8px 16px",
                borderRadius: 999,
                background: "#e4eff7",
                color: primary,
                fontSize: 21,
                fontWeight: 500,
                whiteSpace: "nowrap",
              }}
            >
              <Pin />
              {line(card.area, 40)}
            </div>
          )}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 27,
              fontWeight: 700,
              letterSpacing: "-0.03em",
              color: "#1f2f3d",
            }}
          >
            <Mark size={22} />
            mesto.
          </div>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 510,
          top: 95,
          width: 180,
          height: 180,
          borderRadius: 999,
          border: "7px solid #ffffff",
          background: primary,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          boxShadow: "0 14px 40px -12px rgba(0,0,0,0.45)",
        }}
      >
        {avatar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatar}
            width={166}
            height={166}
            alt=""
            style={{ objectFit: "cover" }}
          />
        ) : (
          <div
            style={{
              display: "flex",
              color: "#ffffff",
              fontSize: 64,
              fontWeight: 700,
            }}
          >
            {visualText(initials(card.name))}
          </div>
        )}
      </div>
    </div>
  );
}
