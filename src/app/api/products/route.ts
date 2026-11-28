import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { actForOwner, requestedOwner } from "@/features/profiles/editor-access";
import { getServerEnv } from "@/lib/env";
import { imageStorageClient } from "@/features/uploads/storage.server";
import { readImageForm, UploadError } from "@/features/uploads/images";
import { processWorkPhoto } from "@/features/works/photos";
import {
  MAX_WORK_PHOTO_BYTES,
  workFileType,
} from "@/features/works/photo-limits";
import {
  productSchema,
  removeProductSchema,
  MAX_PRODUCTS,
} from "@/features/products/schema";
import { readOwnProducts } from "@/features/products/data";
import { cleanupProductAssets } from "@/features/products/storage.server";

export const runtime = "nodejs";
export const maxDuration = 120;
let processing = false;
const headers = { "Cache-Control": "private, no-store" };
const reply = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers });
export async function POST(request: Request) {
  let active = false;
  let profileId: string | null = null;
  let createdAsset: string | undefined;
  try {
    if (
      request.headers.get("origin") !==
      new URL(getServerEnv().NEXT_PUBLIC_SITE_URL).origin
    )
      return reply("forbidden", 403);
    const session = await createClient();
    const {
      data: { user },
      error: authError,
    } = await session.auth.getUser();
    if (authError?.status && authError.status >= 500)
      return reply("unavailable", 503);
    if (!user) return reply("unauthorized", 401);
    const editor = await actForOwner(session, user, requestedOwner(request));
    if (!editor) return reply("forbidden", 403);
    const { client, ownerId } = editor;
    if (processing) return reply("busy", 429);
    processing = active = true;
    const own = await client
      .from("profiles")
      .select("id,revision")
      .eq("owner_id", ownerId)
      .maybeSingle();
    if (own.error) return reply("unavailable", 503);
    if (!own.data) return reply("saveFirst", 409);
    profileId = own.data.id;
    const form = await readImageForm(request, MAX_WORK_PHOTO_BYTES);
    const allowed = [
      "intent",
      "revision",
      "id",
      "name",
      "description",
      "price",
      "file",
    ];
    if (
      [...form.keys()].some(
        (key) => !allowed.includes(key) || form.getAll(key).length !== 1,
      )
    )
      return reply("invalid", 400);
    const remove = form.get("intent") === "remove";
    if (!remove && form.get("intent") !== "save") return reply("invalid", 400);
    const raw = Object.fromEntries(
      [...form.entries()].filter(([key]) => key !== "file" && key !== "intent"),
    );
    const parsed = (remove ? removeProductSchema : productSchema).safeParse(
      raw,
    );
    if (!parsed.success) return reply("invalid", 400);
    if (parsed.data.revision !== own.data.revision)
      return reply("conflict", 409);
    let result;
    if (remove) {
      const input = removeProductSchema.parse(raw);
      result = await client.rpc("remove_product", {
        target_product_id: input.id,
        expected_revision: input.revision,
      });
    } else {
      const input = productSchema.parse(raw);
      const products = await readOwnProducts(client, profileId);
      const existing = products.find((product) => product.id === input.id);
      if (input.id && !existing) return reply("forbidden", 403);
      if (!input.id && products.length >= MAX_PRODUCTS)
        return reply("limit", 422);
      // Retain the saved photo unless a new file is uploaded; never trust a supplied foreign ID.
      let assetId = existing?.asset_id;
      const file = form.get("file");
      if (file instanceof File && file.size) {
        const photo = await processWorkPhoto(
          Buffer.from(await file.arrayBuffer()),
          workFileType(file),
        );
        assetId = randomUUID();
        const path = assetId + ".webp";
        const service = imageStorageClient();
        const stored = await service.storage
          .from("profile-products")
          .upload(path, photo.bytes, { contentType: "image/webp" });
        if (stored.error) throw new Error("Unable to store product photo");
        const recorded = await service.from("product_assets").insert({
          id: assetId,
          profile_id: profileId,
          object_path: path,
          byte_size: photo.bytes.length,
          width: photo.width,
          height: photo.height,
        });
        if (recorded.error) {
          await service.storage.from("profile-products").remove([path]);
          throw new Error("Unable to record product photo");
        }
        createdAsset = assetId;
      }
      if (!assetId) return reply("photoRequired", 400);
      result = await client.rpc("save_product", {
        target_product_id: input.id ?? randomUUID(),
        expected_revision: input.revision,
        product_name: input.name,
        product_description: input.description,
        product_price: input.price,
        target_asset_id: assetId,
      });
    }
    if (result.error)
      return reply(
        result.error.code === "40001"
          ? "conflict"
          : result.error.code === "23514"
            ? "limit"
            : "unavailable",
        result.error.code === "40001" ? 409 : 422,
      );
    const products = await readOwnProducts(client, profileId);
    for (const locale of ["ru", "he"]) {
      revalidatePath(`/${locale}/dashboard`);
      revalidatePath(`/${locale}/dashboard/profile`);
    }
    return NextResponse.json({ revision: result.data, products }, { headers });
  } catch (error) {
    if (error instanceof UploadError) return reply(error.code, error.status);
    return reply("unavailable", 503);
  } finally {
    if (profileId) {
      if (createdAsset) await cleanupProductAssets(profileId, createdAsset);
      await cleanupProductAssets(profileId);
    }
    if (active) processing = false;
  }
}
