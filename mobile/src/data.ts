import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState as Lifecycle } from "react-native";
import type { Locale } from "@/i18n/config";
import { PAGE_SIZE } from "@/features/catalog/schema";
import type { ProfileExtras } from "@/features/catalog/price";
import { parseMedia, type FeedPost } from "@/features/feed/schema";
import { regionCodes } from "@/features/locations/schema";
import { locationMessages } from "@/features/locations/messages";
import { teamCardSchema, type TeamCard } from "@/features/messages/team";
import type { ChatMessage, ThreadSummary } from "@/features/messages/schema";
import { privateProfileImagePath } from "@/features/profiles/image-path";
import { productAttachmentSchema } from "@/features/products/schema";
import { reviewPageSchema } from "@/features/reviews/schema";
import type { WorkItem } from "@/features/works/schema";
import { useApp, useSite } from "./app-state";
import type { Client } from "./site";

/** Thrown with the database's code, so screens can explain known refusals. */
export class DataError extends Error {
  constructor(readonly code: string) {
    super(`Request refused: ${code}`);
  }
}
function must<T>(result: {
  data: T;
  error: { code?: string } | null;
}): NonNullable<T> {
  if (result.error || result.data === null || result.data === undefined)
    throw new DataError(result.error?.code ?? "empty");
  return result.data;
}

/* Lists of cities and categories */

export type Reference = {
  code: string;
  name_ru: string;
  name_he: string;
  name_en?: string | null;
  region_code?: string | null;
};
export const nameOf = (row: Reference, locale: Locale) =>
  locale === "he" ? row.name_he : row.name_ru;

const BATCH = 100; // the server never sends more rows at once
async function readReferences(
  client: Client,
  table: "cities" | "categories",
): Promise<Reference[]> {
  const page = async (from: number) => {
    const result = await client
      .from(table)
      .select(
        table === "cities"
          ? "code,name_ru,name_he,name_en,region_code"
          : "code,name_ru,name_he",
        { count: "exact" },
      )
      .eq("active", true)
      .order("code")
      .range(from, from + BATCH - 1);
    return {
      rows: must(result) as unknown as Reference[],
      total: result.count ?? 0,
    };
  };
  const first = await page(0);
  const starts: number[] = [];
  for (let from = BATCH; from < first.total; from += BATCH) starts.push(from);
  const rest = await Promise.all(starts.map(page));
  return [...first.rows, ...rest.flatMap((part) => part.rows)];
}

const DAY = 24 * 60 * 60 * 1000;
export function useReferences(table: "cities" | "categories") {
  const { client } = useSite();
  return useQuery({
    queryKey: ["references", table],
    queryFn: () => readReferences(client, table),
    staleTime: DAY,
    gcTime: DAY,
  });
}

/** The name of a city or a zone ("zone-north") by its code. */
export function usePlaceName() {
  const { locale } = useApp();
  const cities = useReferences("cities").data;
  return (code: string) => {
    if (!code) return locationMessages[locale].all;
    const region = regionCodes.find((item) => `zone-${item}` === code);
    if (region) return locationMessages[locale][region];
    const city = cities?.find((row) => row.code === code);
    return city ? nameOf(city, locale) : "";
  };
}

/* Catalog */

export type CatalogProfile = {
  slug: string;
  display_name: string;
  description: string;
  description_extra: string;
  theme_color: string;
  avatar_asset_id: string | null;
  category_code: string;
  city_code: string | null;
  service_country: boolean;
  service_city_codes: string[];
  service_region_codes: string[];
  working_hours: unknown;
  by_appointment: boolean;
  rating_count: number;
  rating_sum: number;
};
export type CatalogEntry = CatalogProfile & { extras: ProfileExtras };

const catalogColumns =
  "slug,display_name,description,theme_color,avatar_asset_id,category_code,city_code,service_country,service_city_codes,service_region_codes,working_hours,by_appointment,description_extra,rating_count,rating_sum";
const WORKS_SHOWN = 4;

async function readExtras(client: Client, slugs: string[]) {
  const extras = new Map<string, ProfileExtras>(
    slugs.map((slug) => [slug, { works: [], workCount: 0, products: [] }]),
  );
  if (!slugs.length) return extras;
  const [works, products] = await Promise.all([
    client
      .from("published_works")
      .select("profile_slug,asset_id,kind,position")
      .in("profile_slug", slugs)
      .order("position")
      .order("asset_id")
      .range(0, 999),
    client
      .from("published_products")
      .select("profile_slug,name,price_agorot,position")
      .in("profile_slug", slugs)
      .order("position")
      .order("id")
      .range(0, 999),
  ]);
  // The cards stay useful without works and prices.
  for (const row of works.data ?? []) {
    const entry = extras.get(row.profile_slug);
    if (!entry) continue;
    entry.workCount += 1;
    if (entry.works.length < WORKS_SHOWN)
      entry.works.push({
        assetId: row.asset_id,
        kind: row.kind === "video" ? "video" : "image",
      });
  }
  for (const row of products.data ?? [])
    if (row.price_agorot > 0)
      extras.get(row.profile_slug)?.products.push({
        name: row.name,
        price: row.price_agorot / 100,
      });
  return extras;
}

type CatalogPage = {
  entries: CatalogEntry[];
  count: number;
  /** The words really searched, when a misspelled one was corrected. */
  corrected: string | null;
};

async function readCatalogPage(
  client: Client,
  search: { q: string; city: string; category: string; sort: Sort },
  page: number,
): Promise<CatalogPage> {
  const run = async (text: string) => {
    const result = await client
      .rpc(
        "search_catalog_ranked",
        {
          search_text: text,
          city: search.city || undefined,
          category: search.category || undefined,
          order_by: search.sort || undefined,
        },
        { count: "exact" },
      )
      .select(catalogColumns)
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
    // An offset past the last row: the list simply ended.
    if (result.error?.code === "PGRST103") return { rows: [], count: 0 };
    return {
      rows: must(result) as unknown as CatalogProfile[],
      count: result.count ?? 0,
    };
  };
  let found = await run(search.q);
  let corrected: string | null = null;
  if (!found.count && search.q && page === 0) {
    const fixed = await client.rpc("catalog_search_correction", {
      search_text: search.q,
    });
    if (!fixed.error && fixed.data) {
      const again = await run(fixed.data);
      if (again.count) {
        found = again;
        corrected = fixed.data;
      }
    }
  }
  const extras = await readExtras(
    client,
    found.rows.map((row) => row.slug),
  );
  return {
    entries: found.rows.map((row) => ({
      ...row,
      extras: extras.get(row.slug)!,
    })),
    count: found.count,
    corrected,
  };
}

/** "" is the site's own order. */
export type Sort = "" | "rating";

/** The categories with the most masters, as on the first page of the site. */
export function usePopularCategories() {
  const { client } = useSite();
  return useQuery({
    queryKey: ["references", "popular"],
    staleTime: DAY,
    queryFn: async () => {
      const rows = must(
        await client
          .from("published_profiles")
          .select("category_code")
          .limit(1000),
      );
      const counts = new Map<string, number>();
      for (const row of rows)
        if (row.category_code)
          counts.set(
            row.category_code,
            (counts.get(row.category_code) ?? 0) + 1,
          );
      return [...counts].sort((a, b) => b[1] - a[1]).map(([code]) => code);
    },
  });
}

export function useCatalog(search: {
  q: string;
  city: string;
  category: string;
  sort: Sort;
}) {
  const { client } = useSite();
  return useInfiniteQuery({
    queryKey: ["catalog", search],
    initialPageParam: { page: 0, q: search.q },
    queryFn: ({ pageParam }) =>
      readCatalogPage(client, { ...search, q: pageParam.q }, pageParam.page),
    getNextPageParam: (last, pages, param) =>
      pages.length * PAGE_SIZE < pages[0].count && last.entries.length
        ? { page: pages.length, q: last.corrected ?? param.q }
        : undefined,
  });
}

export function useReviewsShown() {
  const { client } = useSite();
  const query = useQuery({
    queryKey: ["review-config"],
    staleTime: DAY,
    queryFn: async () => {
      const { data } = await client.rpc("review_config");
      const row = data?.[0];
      return {
        enabled: row?.enabled ?? false,
        /** Somebody has a rating, so the order by it makes sense. */
        rated: Boolean(row?.enabled && row.rated),
      };
    },
  });
  return query.data ?? { enabled: false, rated: false };
}

/* A master's page */

async function readMaster(client: Client, address: string) {
  const read = (slug: string) =>
    client
      .from("published_profiles")
      .select(
        "slug,display_name,description,description_extra,category_code,by_appointment,phone,whatsapp,theme_color,avatar_asset_id,cover_asset_id,working_hours,service_country,service_city_codes,service_region_codes,categories(name_ru,name_he),published_works(asset_id,caption,position,kind,width,height,duration_seconds)",
      )
      .eq("slug", slug)
      .maybeSingle();
  let found = await read(address);
  if (!found.error && !found.data) {
    // The master may have changed the address of the page.
    const renamed = await client.rpc("resolve_profile_slug", {
      old_slug: address,
    });
    if (!renamed.error && renamed.data) found = await read(renamed.data);
  }
  if (found.error) throw new DataError(found.error.code);
  if (!found.data) return null;
  const { published_works, categories, ...profile } = found.data;
  const [products, reviews] = await Promise.all([
    client
      .from("published_products")
      .select("id,asset_id,name,description,price_agorot,position")
      .eq("profile_slug", profile.slug)
      .order("position")
      .order("id"),
    client.rpc("profile_review_page", { target_slug: profile.slug }),
  ]);
  const works: WorkItem[] = [...published_works]
    .sort(
      (a, b) => a.position - b.position || a.asset_id.localeCompare(b.asset_id),
    )
    .map((row) => ({
      assetId: row.asset_id,
      caption: row.caption,
      kind: row.kind === "video" ? "video" : "image",
      width: row.width,
      height: row.height,
      duration: row.duration_seconds,
    }));
  return {
    ...profile,
    category: categories,
    works,
    products: must(products),
    // Null while reviews are switched off.
    reviews: reviewPageSchema.nullable().catch(null).parse(reviews.data),
  };
}
export type Master = NonNullable<Awaited<ReturnType<typeof readMaster>>>;

export function useMaster(slug: string) {
  const { client } = useSite();
  return useQuery({
    queryKey: ["master", slug],
    queryFn: () => readMaster(client, slug),
  });
}

/* Feed */

type FeedRow = {
  id: string;
  short_id: string;
  kind: string;
  lang: string;
  body: string;
  offer_until: string | null;
  offer_price_agorot: number | null;
  published_at: string;
  edited_at: string | null;
  profile_slug: string;
  display_name: string;
  avatar_asset_id: string | null;
  theme_color: string;
  liked: boolean;
  like_count: number | null;
  media: unknown;
};
const toPost = (row: FeedRow): FeedPost => ({
  id: row.id,
  code: row.short_id,
  kind: row.kind as FeedPost["kind"],
  lang: row.lang === "he" ? "he" : "ru",
  body: row.body,
  offerUntil: row.offer_until,
  offerPrice: row.offer_price_agorot,
  publishedAt: row.published_at,
  editedAt: row.edited_at,
  profileSlug: row.profile_slug,
  displayName: row.display_name,
  avatarAssetId: row.avatar_asset_id,
  themeColor: row.theme_color,
  liked: row.liked,
  likeCount: row.like_count,
  media: parseMedia(row.media),
});

const FEED_PAGE = 10;
type Cursor = { at: string; id: string } | null;
const nextCursor = (posts: FeedPost[]): Cursor | undefined => {
  const last = posts[posts.length - 1];
  return last && posts.length === FEED_PAGE
    ? { at: last.publishedAt, id: last.id }
    : undefined;
};

/** Every post, or those of one master. */
export function useFeed(slug: string | null, kind: "offer" | null = null) {
  const { client, config } = useSite();
  const { session } = useApp();
  return useInfiniteQuery({
    queryKey: ["feed", slug, kind, session?.user.id ?? null],
    enabled: config.feed,
    initialPageParam: null as Cursor,
    queryFn: async ({ pageParam }) => {
      const page = {
        before_at: pageParam?.at,
        before_id: pageParam?.id,
        page_size: FEED_PAGE,
      };
      const result = slug
        ? await client.rpc("feed_profile_posts", { target_slug: slug, ...page })
        : await client.rpc("feed_nearby", {
            place: "", // the order is by date alone
            kind_filter: kind as unknown as string, // null is every kind
            after_tier: pageParam ? 0 : undefined,
            ...page,
          });
      return (must(result) as FeedRow[]).map(toPost);
    },
    getNextPageParam: nextCursor,
  });
}

/* Account */

export function useAccount() {
  const { client } = useSite();
  const { session } = useApp();
  const id = session?.user.id;
  return useQuery({
    queryKey: ["account", id],
    enabled: Boolean(id),
    queryFn: async () => {
      const [identity, profile] = await Promise.all([
        client
          .from("account_identities")
          .select("display_name,avatar_asset_id,revision")
          .eq("user_id", id!)
          .maybeSingle(),
        client
          .from("profiles")
          .select(
            "display_name,avatar_asset_id,profile_publications(published_slug,moderation_blocked)",
          )
          .eq("owner_id", id!)
          .maybeSingle(),
      ]);
      if (identity.error) throw new DataError(identity.error.code);
      if (profile.error) throw new DataError(profile.error.code);
      const publication = [profile.data?.profile_publications ?? []].flat()[0];
      return {
        name: identity.data?.display_name ?? "",
        avatar: identity.data?.avatar_asset_id
          ? `/api/account/avatar/${identity.data.avatar_asset_id}`
          : null,
        revision: identity.data?.revision ?? 0,
        /** Null for a client without a master's page. */
        page: profile.data
          ? {
              name: profile.data.display_name,
              avatar: profile.data.avatar_asset_id
                ? privateProfileImagePath(profile.data.avatar_asset_id)
                : null,
              slug:
                publication?.published_slug && !publication.moderation_blocked
                  ? publication.published_slug
                  : null,
            }
          : null,
      };
    },
  });
}

export async function hasConsent(
  client: Client,
  userId: string,
  version: string,
) {
  const { data, error } = await client
    .from("user_consents")
    .select("policy_version")
    .eq("user_id", userId)
    .eq("kind", "terms")
    .eq("policy_version", version)
    .limit(1);
  // An outage must not lock people out; the next start asks again.
  return Boolean(error) || data!.length > 0;
}

/* Messages */

export const chatKeys = {
  unread: (user: string | undefined) => ["chat", user, "unread"],
  threads: (user: string | undefined) => ["chat", user, "threads"],
  thread: (user: string | undefined, id: string) => ["chat", user, "one", id],
};

export function useUnread() {
  const { client } = useSite();
  const { session } = useApp();
  const user = session?.user.id;
  return useQuery({
    queryKey: chatKeys.unread(user),
    enabled: Boolean(user),
    refetchInterval: 20_000,
    queryFn: async () => must(await client.rpc("chat_unread_count")),
  });
}

async function readThreads(
  client: Client,
  userId: string,
  page: number,
): Promise<{ threads: ThreadSummary[]; more: boolean }> {
  const list = must(
    await client.rpc("list_chat_threads", { page_number: page }),
  );
  const items = list.slice(0, 20);
  if (!items.length) return { threads: [], more: false };
  const ids = items.map((item) => item.id);
  const [peers, rows] = await Promise.all([
    client.rpc("chat_peer_identities", { target_threads: ids }),
    client
      .from("chat_threads")
      .select("id,team,customer_id,professional_id")
      .in("id", ids),
  ]);
  const identity = new Map(must(peers).map((peer) => [peer.thread_id, peer]));
  const threads = new Map(must(rows).map((row) => [row.id, row]));
  const cards = new Map<string, TeamCard | null>();
  for (const row of threads.values()) {
    if (!row.team) continue;
    const last = await client
      .from("chat_messages")
      .select("card")
      .eq("thread_id", row.id)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    cards.set(row.id, teamCardSchema.safeParse(last.data?.card).data ?? null);
  }
  return {
    threads: items.map((item) => {
      const row = threads.get(item.id);
      const other =
        row?.customer_id === userId ? row.professional_id : row?.customer_id;
      return {
        ...item,
        label: identity.get(item.id)?.label ?? item.label,
        avatar_url: identity.get(item.id)?.avatar_url ?? null,
        team: row?.team ?? false,
        team_card: cards.get(item.id) ?? null,
        peer_deleted: Boolean(row) && other == null,
      };
    }),
    more: list.length > 20,
  };
}

export function useThreads() {
  const { client } = useSite();
  const { session } = useApp();
  const user = session?.user.id;
  return useInfiniteQuery({
    queryKey: chatKeys.threads(user),
    enabled: Boolean(user),
    refetchInterval: 20_000,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => readThreads(client, user!, pageParam),
    getNextPageParam: (last, pages) =>
      last.more ? pages.length + 1 : undefined,
  });
}

export async function readThread(client: Client, id: string, userId: string) {
  const { data, error } = await client
    .from("chat_threads")
    .select(
      "id,customer_id,professional_id,customer_name,professional_name,profile_slug,customer_blocked,professional_blocked,customer_read_id,professional_read_id,team",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new DataError(error.code);
  if (!data) return null;
  const professional = data.professional_id === userId;
  const peer = must(
    await client.rpc("chat_peer_identities", { target_threads: [id] }),
  )[0];
  return {
    id,
    label:
      peer?.label ??
      (professional ? data.customer_name : data.professional_name),
    avatar: peer?.avatar_url ?? null,
    slug: data.profile_slug,
    professional,
    team: data.team,
    blockedByMe: professional
      ? data.professional_blocked
      : data.customer_blocked,
    blockedByOther: professional
      ? data.customer_blocked
      : data.professional_blocked,
    otherReadId:
      (professional ? data.customer_read_id : data.professional_read_id) ?? 0,
    peerDeleted:
      (professional ? data.customer_id : data.professional_id) == null,
  };
}

const MESSAGE_PAGE = 40;
/** Newest first, as the chat list is drawn. */
export async function readMessages(
  client: Client,
  thread: string,
  userId: string,
  before: number | null,
): Promise<{ messages: ChatMessage[]; more: boolean }> {
  let select = client
    .from("chat_messages")
    .select("id,body,sender_id,created_at,product,card")
    .eq("thread_id", thread)
    .order("id", { ascending: false })
    .limit(MESSAGE_PAGE + 1);
  if (before) select = select.lt("id", before);
  const rows = must(await select);
  return {
    messages: rows.slice(0, MESSAGE_PAGE).map((row) => ({
      id: row.id,
      text: row.body,
      mine: row.sender_id === userId,
      createdAt: row.created_at,
      product: productAttachmentSchema.safeParse(row.product).data ?? null,
      card: teamCardSchema.safeParse(row.card).data ?? null,
    })),
    more: rows.length > MESSAGE_PAGE,
  };
}

/** Fresh chats and the person's own page after a visit to the site. */
export function useRefreshOnReturn() {
  const queries = useQueryClient();
  useEffect(() => {
    const listener = Lifecycle.addEventListener("change", (state) => {
      if (state !== "active") return;
      for (const key of ["chat", "account", "own", "master"])
        void queries.invalidateQueries({ queryKey: [key] });
    });
    return () => listener.remove();
  }, [queries]);
}
