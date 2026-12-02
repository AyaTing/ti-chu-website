import { defineCollection, z } from "astro:content";
import { glob } from "astro/loaders";

const projects = defineCollection({
  loader: glob({
    pattern: "*.md",
    base: "./src/content/projects",
  }),
  schema: z.object({
    title: z.string(),
    // 後台沒選分類或沒放主圖時不要讓整個網站建置失敗：分類預設「其他」，主圖預設空字串（顯示灰底佔位）
    category: z.preprocess(
      (v) => v || "其他",
      z.enum(["住宅", "商業空間", "設計作品", "其他"]),
    ),
    heroImage: z.preprocess((v) => v ?? "", z.string()),
    images: z.array(z.string()).optional(),
    order: z.number().default(0),
    featured: z.boolean().default(false),
  }),
});

export const collections = { projects };
