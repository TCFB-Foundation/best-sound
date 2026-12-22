import { defineCollection } from "astro:content";
import { file } from "astro/loaders";
import { z } from "astro/zod";
import { cityNames } from "./i18n/cities";

const localized = z.object({ ru: z.string().min(1), en: z.string().min(1), it: z.string().min(1) });

const artists = defineCollection({
  loader: file("src/content/artists.json"),
  schema: z.object({
    order: z.number().int(),
    name: z.string().min(1),
    genre: localized,
    description: localized,
    bio: localized,
    /** BS-R34: recordings to start with; they are not repeated in the biography. */
    listen: z.array(z.object({ title: z.string().min(1), note: localized })).min(1),
    sources: z.array(z.object({ name: z.string().min(1), url: z.url() })).min(1)
  })
});

const tours = defineCollection({
  loader: file("src/content/tours.json"),
  schema: z.object({
    artist: z.enum(["safina", "turner", "paciotti"]),
    year: z.number().int().min(2000).max(2100),
    /** File name in src/assets/photos/. Optional: without it the card draws a generative cover (BS-R11, BS-R17). */
    photo: z.string().regex(/\.(jpe?g|png)$/i).optional(),
    title: localized,
    dates: z
      .array(
        z.object({
          date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").refine(d => !Number.isNaN(Date.parse(d + "T12:00:00Z")) && new Date(d + "T12:00:00Z").toISOString().startsWith(d), "date does not exist"),
          city: z.string().refine(c => c in cityNames, { message: "unknown city: add it to src/i18n/cities.ts" })
        })
      )
      .min(1)
  })
});

export const collections = { artists, tours };
