import { expect, it } from "vitest";
import {
  albumItems,
  parseCollections,
  photoPath,
  photoShareUrl,
} from "../../src/features/photos/schema";
import type { WorkItem } from "../../src/features/works/schema";

const id = (n: number) => `c1f7c3bc-8ec1-49ba-96c9-26f8a3e417c${n}`;
const work = (n: number): WorkItem => ({
  assetId: id(n),
  caption: "",
  kind: "image",
  width: 1,
  height: 1,
  duration: null,
});

it("reads albums and post photos, and falls back to none on bad data", () => {
  const parsed = parseCollections({
    albums: [{ id: id(1), title: "Торты", photos: [id(3), id(9)] }],
    wall: [{ id: id(5), caption: "Крем", width: 10, height: 20 }],
  });
  expect(albumItems(parsed.albums[0], [work(2), work(3)])).toEqual([work(3)]);
  expect(photoPath(parsed.wall[0])).toBe(`/api/post-media/${id(5)}`);
  expect(photoPath(work(2))).toBe(`/api/work-media/${id(2)}`);
  expect(parseCollections(null)).toEqual({ albums: [], wall: [] });
});

it("links to one photo on the public page, wall photos inside their album", () => {
  const page = "https://mesto.example/p/anna";
  expect(photoShareUrl(page, work(2))).toBe(`${page}?tab=works&photo=${id(2)}`);
  expect(photoShareUrl(page, { ...work(2), source: "wall" })).toBe(
    `${page}?tab=works&album=wall&photo=${id(2)}`,
  );
});
