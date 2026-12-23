import { z } from "zod";
export const periods = ["ancient", "medieval", "industrial", "modern"] as const;
export const scales = ["empty", "small", "medium", "large"] as const;
const id = z.number().int().nonnegative();
export const view = z.object({
  type: z
    .string()
    .regex(/^(city|[DW][0-9]+|settlement|ruin)$/)
    .default("city"),
  name: z.string().max(200).default("City"),
  era: z.enum(periods).default("ancient"),
  density: z.enum(scales).default("small"),
  pop: id.default(1),
  stage: id.max(4).default(0),
  unrest: z.number().default(0),
  combat: z.boolean().default(false),
  hp: z.number().default(100),
  flag: z
    .string()
    .regex(/^#[a-fA-F0-9]{6}$/)
    .default("#dbab54"),
  capital: z.boolean().default(false),
  walls: z.boolean().default(false),
  protected: z.boolean().default(false),
  landmarks: z.array(z.string().regex(/^[BW][0-9]+$/)).default([]),
  building: z.string().default(""),
  progress: z.number().min(0).max(1).default(0),
  faith: z.string().max(16).default(""),
  future: z.boolean().default(false),
  style: z
    .enum(["Local", "Snow", "Desert", "Coastal", "Temperate"])
    .default("Local"),
  mirror: z.boolean().default(false),
  owner: id.default(0),
  turn: id.default(0),
  anchor: id.default(0),
  school: z.string().default(""),
  followers: z.record(z.string(), id).default({}),
  pillaged: z.boolean().default(false),
});
export type View = z.infer<typeof view>;
export const snapshots = z.record(z.string(), view);
export const architecture = z.record(z.string().regex(/^\d+$/), view.partial());
