import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS } from "@/features/works/schema";
import type { Upload } from "./api";

/** Longest side sent to the site, which makes its own sizes from it. */
const LONGEST = 2400;
export type Picked = { upload: Upload; preview: string; video: boolean };
export type PickProblem = "damaged" | "videoTooLarge";

/** Turned upright, made smaller and saved as JPEG: any phone's photo fits. */
async function prepare(
  asset: ImagePicker.ImagePickerAsset,
  longest = LONGEST,
): Promise<Picked> {
  const context = ImageManipulator.manipulate(asset.uri);
  if (Math.max(asset.width, asset.height) > longest)
    context.resize(
      asset.width >= asset.height ? { width: longest } : { height: longest },
    );
  const image = await context.renderAsync();
  const saved = await image.saveAsync({
    compress: 0.88,
    format: SaveFormat.JPEG,
  });
  return {
    preview: saved.uri,
    upload: { uri: saved.uri, name: "photo.jpg", type: "image/jpeg" },
    video: false,
  };
}

/** A photo that is already on the site or in memory, by its address. */
export async function photoFrom(uri: string): Promise<Picked> {
  const image = await ImageManipulator.manipulate(uri).renderAsync();
  const saved = await image.saveAsync({
    compress: 0.9,
    format: SaveFormat.JPEG,
  });
  return {
    preview: saved.uri,
    upload: { uri: saved.uri, name: "photo.jpg", type: "image/jpeg" },
    video: false,
  };
}

/** One photo, cut to the asked shape by the phone's own editor. */
export async function pickPhoto(shape?: [number, number]) {
  const answer = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
    ...(shape ? { allowsEditing: true, aspect: shape } : {}),
  });
  if (answer.canceled) return null;
  return prepare(answer.assets[0], shape ? 1600 : LONGEST);
}

/** Several photos and videos at once. */
export async function pickMany(limit: number) {
  const answer = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit: limit,
    orderedSelection: true,
    quality: 1,
  });
  const items: Picked[] = [];
  const problems = new Set<PickProblem>();
  for (const asset of answer.assets ?? []) {
    if (asset.type === "video") {
      if (
        (asset.fileSize ?? 0) > MAX_VIDEO_BYTES ||
        (asset.duration ?? 0) > (MAX_VIDEO_SECONDS + 1) * 1000
      ) {
        problems.add("videoTooLarge");
        continue;
      }
      const type = asset.mimeType ?? "video/mp4";
      items.push({
        preview: asset.uri,
        upload: {
          uri: asset.uri,
          name: asset.fileName ?? "video.mp4",
          type,
        },
        video: true,
      });
      continue;
    }
    try {
      items.push(await prepare(asset));
    } catch {
      problems.add("damaged");
    }
  }
  return { items, problems: [...problems] };
}
