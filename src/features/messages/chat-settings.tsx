"use client";

import { Dialog } from "@base-ui/react/dialog";
import type { Locale } from "@/i18n/config";
import type { PaletteId } from "@/features/appearance/palettes";
import { palettes } from "@/features/appearance/palettes";
import { chatBackgroundNames, chatMessages } from "./messages";
import { chatBackgrounds, type ChatBackground } from "./schema";
import { ChatIcon } from "./messenger-ui";
import styles from "./messenger.module.css";

/** Settings of one conversation: the viewer's background and the colors. */
export function ChatSettings({
  locale,
  open,
  onOpenChange,
  palette,
  background,
  onBackground,
  pending,
  error,
}: {
  locale: Locale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  palette: PaletteId | null;
  background: ChatBackground;
  onBackground: (background: ChatBackground) => void;
  pending: boolean;
  error: string;
}) {
  const t = chatMessages[locale];
  const names = chatBackgroundNames[locale];
  const paletteName = palette
    ? palettes.find((item) => item.id === palette)?.name[locale]
    : null;
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.settingsBackdrop} />
        <Dialog.Viewport className={styles.settingsViewport}>
          <Dialog.Popup
            className={styles.settingsPopup}
            data-palette={palette ?? undefined}
            dir={locale === "he" ? "rtl" : "ltr"}
            aria-busy={pending}
          >
            <div className={styles.settingsHead}>
              <Dialog.Title className={styles.settingsTitle}>
                {t.dialogSettings}
              </Dialog.Title>
              <Dialog.Close
                className={styles.iconButton}
                aria-label={t.close}
                title={t.close}
              >
                <ChatIcon name="close" />
              </Dialog.Close>
            </div>
            <Dialog.Description className={styles.settingsHint}>
              {t.dialogSettingsHint}
            </Dialog.Description>
            <fieldset className={styles.settingsGroup}>
              <legend>{t.backgroundTitle}</legend>
              <div className={styles.backgroundGrid}>
                {chatBackgrounds.map((option) => (
                  <label key={option} className={styles.backgroundOption}>
                    <input
                      type="radio"
                      name="chat-background"
                      value={option}
                      checked={background === option}
                      disabled={pending}
                      onChange={() => onBackground(option)}
                    />
                    <span
                      className={styles.backgroundSwatch}
                      data-background={option}
                      aria-hidden="true"
                    >
                      <i />
                      <i data-mine="true" />
                    </span>
                    <span className={styles.backgroundName}>
                      {names[option]}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            <section className={styles.settingsGroup}>
              <h3>{t.colorsTitle}</h3>
              <p className={styles.colorsNote}>
                <span className={styles.colorsChip} aria-hidden="true" />
                <span>
                  {palette ? t.colorsFromPage : t.colorsDefault}
                  {paletteName && <strong> · {paletteName}</strong>}
                </span>
              </p>
            </section>
            <p aria-live="polite" className={styles.settingsStatus}>
              {error ? (
                <span role="alert">{error}</span>
              ) : pending ? (
                t.backgroundSaving
              ) : (
                ""
              )}
            </p>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
