import { useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { photoError, photoMessages } from "@/features/photos/messages";
import {
  albumItems,
  MAX_ALBUM_TITLE,
  MAX_ALBUMS,
  MAX_CAPTION,
  photoPath,
  WALL_ALBUM,
  type PhotoAlbum,
} from "@/features/photos/schema";
import { MAX_VIDEOS, MAX_WORKS, type WorkItem } from "@/features/works/schema";
import { ApiError, askSite } from "~/api";
import { useApp, useSite } from "~/app-state";
import { confirmed } from "~/ask";
import { FormScreen } from "~/form-screen";
import { OwnGate } from "~/own-gate";
import {
  problemText,
  SaveError,
  showSaved,
  useOwnRefresh,
  type OwnPage,
} from "~/own-page";
import { TextLink } from "~/parts";
import { pickMany } from "~/pick";
import { Sheet } from "~/sheet";
import { SideScroll } from "~/side-scroll";
import { Stack } from "~/stack";
import { strings } from "~/strings";
import { EDGE, useTheme } from "~/theme";
import { toast } from "~/toast";
import { Button, Chip, Field, Icon, SiteImage, Tap, Text } from "~/ui";

const GAP = 4;

export default function Works() {
  const { locale } = useApp();
  return (
    <>
      <Stack.Screen options={{ title: photoMessages[locale].title }} />
      <OwnGate>{(own) => <Photos own={own} />}</OwnGate>
    </>
  );
}

function Photos({ own }: { own: OwnPage }) {
  const site = useSite();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const { locale } = useApp();
  const refresh = useOwnRefresh();
  const t = photoMessages[locale];
  const { works } = own;
  const { albums, wall } = own.photos;
  const [chosen, setChosen] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [naming, setNaming] = useState<PhotoAlbum | "new" | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const album = albums.find((item) => item.id === chosen);
  const items =
    chosen === WALL_ALBUM ? wall : album ? albumItems(album, works) : works;
  const columns = width >= 700 ? 5 : 3;
  const side = Math.floor((width - 2 * EDGE - GAP * (columns - 1)) / columns);
  const index = items.findIndex((item) => item.assetId === openId);

  async function add() {
    const free = MAX_WORKS - works.length;
    if (free <= 0) return toast(t.limit, true);
    let revision = own.draft.revision;
    let added = 0;
    let failure: string | null = null;
    try {
      const { items: picked, problems } = await pickMany(Math.min(free, 20));
      if (problems.length) failure = t[problems[0]];
      const total = picked.length;
      let videos = works.filter((item) => item.kind === "video").length;
      for (const [position, one] of picked.entries()) {
        if (one.video && (videos += 1) > MAX_VIDEOS) {
          failure = t.limit;
          continue;
        }
        const tell = (share: number) =>
          setProgress(
            `${strings[locale].uploading} ${position + 1}/${total} · ${Math.round(share * 100)}%`,
          );
        tell(0);
        try {
          const answer = await askSite(
            site,
            "/api/works",
            {
              file: one.upload,
              revision: String(revision),
              caption: "",
              albumId: album?.id,
            },
            { onProgress: tell },
          );
          revision = Number(answer.revision);
          added += 1;
        } catch (reason) {
          failure = photoError(
            t,
            reason instanceof ApiError ? reason.code : undefined,
            one.video,
          );
          // Without a connection the rest would fail the same way.
          if (reason instanceof ApiError && reason.code === "unavailable")
            break;
        }
      }
      if (added) await showSaved(site.client, own.draft, "catalog", revision);
    } catch (reason) {
      failure =
        reason instanceof SaveError ? problemText(reason, locale) : t.failed;
    }
    setProgress(null);
    await refresh();
    if (failure) toast(failure, true);
    else if (added) toast(t.uploaded);
  }

  return (
    <FormScreen>
      {chosen !== WALL_ALBUM && (
        <Button
          title={progress ?? t.addLabel}
          disabled={progress !== null}
          icon={<Icon name="plus" color={colors.primaryForeground} />}
          onPress={() => void add()}
          testID="works-add"
        />
      )}
      <SideScroll
        style={{ flexGrow: 0, marginHorizontal: -EDGE }}
        contentContainerStyle={{ gap: 8, paddingHorizontal: EDGE }}
      >
        <Chip
          framed
          title={t.all}
          selected={!chosen}
          onPress={() => setChosen("")}
        />
        {albums.map((item) => (
          <Chip
            key={item.id}
            framed
            title={item.title}
            selected={item.id === chosen}
            onPress={() => setChosen(item.id)}
          />
        ))}
        {wall.length > 0 && (
          <Chip
            framed
            title={t.wall}
            selected={chosen === WALL_ALBUM}
            onPress={() => setChosen(WALL_ALBUM)}
          />
        )}
        {albums.length < MAX_ALBUMS && (
          <Chip
            framed
            icon="plus"
            title={t.createAlbum}
            onPress={() => setNaming("new")}
          />
        )}
      </SideScroll>
      {album && (
        <View style={{ flexDirection: "row", gap: 20 }}>
          <TextLink title={t.renameAlbum} onPress={() => setNaming(album)} />
          <TextLink
            title={t.deleteAlbum}
            onPress={() =>
              confirmed(
                t.deleteAlbumConfirm,
                t.remove,
                t.cancel,
                () =>
                  void site.client
                    .rpc("delete_photo_album", { target_album: album.id })
                    .then(async ({ error }) => {
                      if (error) return toast(t.failed, true);
                      setChosen("");
                      await refresh();
                    }),
              )
            }
          />
        </View>
      )}
      <View style={styles.grid}>
        {items.map((item, position) => (
          <Tap
            key={item.assetId}
            accessibilityLabel={`${item.kind === "video" ? t.video : t.photo} ${position + 1}`}
            onPress={() => setOpenId(item.assetId)}
            style={[
              styles.tile,
              { backgroundColor: colors.muted, height: side, width: side },
            ]}
          >
            <SiteImage
              mine
              path={photoPath(item, item.kind === "video")}
              style={StyleSheet.absoluteFill}
            />
            {item.kind === "video" && (
              <Icon name="play" color="#ffffff" fill="#ffffff" />
            )}
          </Tap>
        ))}
      </View>
      {index >= 0 && (
        <PhotoSheet
          key={items[index].assetId}
          own={own}
          item={items[index]}
          onClose={() => setOpenId(null)}
        />
      )}
      {naming && (
        <AlbumSheet
          album={naming === "new" ? null : naming}
          onClose={(id) => {
            setNaming(null);
            if (id) setChosen(id);
          }}
        />
      )}
    </FormScreen>
  );
}

function PhotoSheet({
  own,
  item,
  onClose,
}: {
  own: OwnPage;
  item: WorkItem;
  onClose: () => void;
}) {
  const site = useSite();
  const { colors } = useTheme();
  const { locale } = useApp();
  const refresh = useOwnRefresh();
  const t = photoMessages[locale];
  const words = strings[locale];
  const [caption, setCaption] = useState(item.caption);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const wall = item.source === WALL_ALBUM;
  const { albums } = own.photos;
  const album = albums.find((one) => one.photos.includes(item.assetId));
  const position = own.works.findIndex((one) => one.assetId === item.assetId);

  async function run(action: () => Promise<unknown>, close: boolean) {
    setBusy(true);
    setError("");
    try {
      await action();
      await refresh();
      if (close) return onClose();
    } catch (reason) {
      setError(
        reason instanceof ApiError && reason.code !== "conflict"
          ? photoError(t, reason.code)
          : reason instanceof ApiError || reason instanceof SaveError
            ? problemText(reason, locale)
            : t.failed,
      );
      await refresh();
    }
    setBusy(false);
  }
  const patch = async (fields: Record<string, string>) => {
    const answer = await askSite(
      site,
      "/api/works",
      { ...fields, revision: String(own.draft.revision) },
      { method: "PATCH" },
    );
    await showSaved(site.client, own.draft, "catalog", Number(answer.revision));
  };
  const post = async (edit: { new_caption: string; remove_photo: boolean }) => {
    const result = await site.client.rpc("change_wall_photo", {
      target_media: item.assetId,
      ...edit,
    });
    if (result.error) throw new Error(result.error.code);
  };
  function shift(by: 1 | -1) {
    const order = own.works.map((one) => one.assetId);
    [order[position], order[position + by]] = [
      order[position + by],
      order[position],
    ];
    void run(() => patch({ intent: "reorder", order: order.join(",") }), false);
  }
  return (
    <Sheet
      open
      onClose={onClose}
      bar={
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            kind="danger"
            title={t.remove}
            disabled={busy}
            style={{ flex: 1 }}
            onPress={() =>
              confirmed(
                wall
                  ? t.removeWall
                  : item.kind === "video"
                    ? t.removeVideo
                    : t.removePhoto,
                t.remove,
                t.cancel,
                () =>
                  void run(
                    () =>
                      wall
                        ? post({ new_caption: "", remove_photo: true })
                        : patch({ intent: "remove", assetId: item.assetId }),
                    true,
                  ),
              )
            }
          />
          <Button
            title={t.save}
            busy={busy}
            disabled={caption.trim() === item.caption}
            style={{ flex: 1 }}
            testID="photo-save"
            onPress={() =>
              void run(
                () =>
                  wall
                    ? post({ new_caption: caption.trim(), remove_photo: false })
                    : patch({
                        intent: "caption",
                        assetId: item.assetId,
                        caption: caption.trim(),
                      }),
                true,
              )
            }
          />
        </View>
      }
    >
      <SiteImage
        mine
        contentFit="contain"
        path={photoPath(item, item.kind === "video")}
        style={[styles.preview, { backgroundColor: colors.muted }]}
      />
      {!wall && own.works.length > 1 && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            small
            kind="outline"
            title={words.moveBack}
            disabled={busy || position <= 0}
            onPress={() => shift(-1)}
            style={{ flex: 1 }}
          />
          <Button
            small
            kind="outline"
            title={words.moveOn}
            disabled={busy || position >= own.works.length - 1}
            onPress={() => shift(1)}
            style={{ flex: 1 }}
          />
        </View>
      )}
      <Field
        label={t.caption}
        value={caption}
        onChangeText={setCaption}
        maxLength={MAX_CAPTION}
        testID="photo-caption"
      />
      {!wall && albums.length > 0 && (
        <View style={{ gap: 8 }}>
          <Text size={14} weight="medium">
            {t.album}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {[{ id: "", title: t.noAlbum }, ...albums].map((one) => (
              <Chip
                key={one.id}
                framed
                title={one.title}
                selected={(album?.id ?? "") === one.id}
                onPress={() =>
                  !busy &&
                  void run(async () => {
                    const result = await site.client.rpc("move_photo", {
                      target_asset: item.assetId,
                      target_album: one.id || undefined,
                    });
                    if (result.error) throw new Error(result.error.code);
                  }, false)
                }
              />
            ))}
          </View>
        </View>
      )}
      {error !== "" && <Text tone="danger">{error}</Text>}
    </Sheet>
  );
}

function AlbumSheet({
  album,
  onClose,
}: {
  album: PhotoAlbum | null;
  onClose: (id?: string) => void;
}) {
  const { client } = useSite();
  const t = photoMessages[useApp().locale];
  const refresh = useOwnRefresh();
  const [title, setTitle] = useState(album?.title ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save() {
    setBusy(true);
    const result = await client.rpc("save_photo_album", {
      album_title: title.trim(),
      target_album: album?.id,
    });
    if (result.error) {
      setBusy(false);
      return setError(result.error.code === "23514" ? t.albumLimit : t.failed);
    }
    await refresh();
    onClose(typeof result.data === "string" ? result.data : album?.id);
  }
  return (
    <Sheet
      open
      title={album ? t.renameAlbum : t.createAlbum}
      onClose={() => onClose()}
      bar={
        <Button
          title={t.save}
          busy={busy}
          disabled={!title.trim()}
          onPress={() => void save()}
          testID="album-save"
        />
      }
    >
      <Field
        label={t.albumName}
        value={title}
        onChangeText={setTitle}
        maxLength={MAX_ALBUM_TITLE}
        error={error}
        testID="album-name"
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  preview: { borderRadius: 14, height: 240, width: "100%" },
  tile: {
    alignItems: "center",
    borderRadius: 10,
    justifyContent: "center",
    overflow: "hidden",
  },
});
