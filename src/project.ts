import { z } from "zod";
const percent = z.number().min(0).max(100);
const color = z.string().regex(/^#[0-9a-f]{6}$/i);
const path = z
  .string()
  .max(32767)
  .regex(
    /^[A-Za-z]:[\\/][^<>:"|?*\x00]+\.(mp4|mov|m4v|webm|mkv|avi|mpeg|mpg|ogv|wmv|ts|m2ts|3gp|flv|av1|ogg)$/i,
  );
export const logoPath = z
  .string()
  .max(32767)
  .regex(
    /^[A-Za-z]:[\\/][^<>:"|?*\x00]+\.(png|jpe?g|jfif|svg|webp|gif|bmp|avif|ico)$/i,
  );
const logoDefaults = { logoX: 95, logoY: 5, logoSize: 20 };
export const spacingRange = { min: -10, max: 60 };
const textDefaults = { letterSpacing: 10, textTransparency: 0, visible: 100 };
export const StepSchema = z.object({
  logo: logoPath.or(z.literal("")).default(""),
  logoX: percent.default(logoDefaults.logoX),
  logoY: percent.default(logoDefaults.logoY),
  logoSize: percent.min(1).default(logoDefaults.logoSize),
  text: z.string().max(160),
  duration: z.number().int().min(1).max(359999),
  textColor: color,
  font: z.enum([
    "Arial",
    "Arial Black",
    "Segoe UI",
    "Impact",
    "Georgia",
    "Verdana",
    "Courier New",
    "Times New Roman",
  ]),
  motion: z.enum(["float", "still", "pulse", "focus", "shine"]),
  size: percent,
  drift: percent,
  visible: percent.default(textDefaults.visible),
  letterSpacing: z
    .number()
    .min(spacingRange.min)
    .max(spacingRange.max)
    .default(textDefaults.letterSpacing),
  textTransparency: percent.default(textDefaults.textTransparency),
  shadeColor: color,
  transparency: percent,
  scene: z
    .number()
    .int()
    .refine((n) => [0, 1, 2, 5, 8, 9, 12, 13, 14, 20, 21].includes(n)),
  speed: percent,
  bend: percent,
  density: percent,
  glow: percent,
  palette: z.number().int().min(0).max(4),
  fadeTime: z.number().min(0.5).max(5),
  videoUrl: z.string().max(4096),
  videos: z.array(path).max(10000),
});
export const ProjectSchema = z
  .object({
    format: z.literal("orbit"),
    version: z.literal(1),
    repeat: z.boolean(),
    index: z.number().int().nonnegative(),
    steps: z.array(StepSchema).min(1).max(5000),
  })
  .refine((p) => p.index < p.steps.length);
export type Project = z.infer<typeof ProjectSchema>;
export type Step = z.infer<typeof StepSchema>;
export const styleDefaults = {
  ...logoDefaults,
  speed: 55,
  bend: 65,
  density: 48,
  glow: 75,
  size: 68,
  drift: 44,
  ...textDefaults,
  palette: 0,
  shadeColor: "#000000",
  transparency: 75,
  textColor: "#ffffff",
  font: "Arial",
  motion: "float",
  fadeTime: 2,
} as const;
export function makeStep(text: string, scene = 1): Step {
  return {
    ...styleDefaults,
    logo: "",
    text,
    scene,
    duration: 60,
    videoUrl: "",
    videos: [],
  };
}
export function newProject(demo = false): Project {
  return {
    format: "orbit",
    version: 1,
    index: 0,
    repeat: false,
    steps: demo
      ? [makeStep("ORBIT"), makeStep("ПРИЗМА", 9), makeStep("ГОРИЗОНТ", 12)]
      : [makeStep("")],
  };
}
export type Command = "new" | "open" | "save" | "saveAs" | "close" | "startup";
export type OpenResult = { project: Project; path: string; missing: string[] };
export interface Desktop {
  filePath(file: File): string;
  open(startup: boolean): Promise<OpenResult | null>;
  save(project: Project, as: boolean): Promise<string | null>;
  confirm(): Promise<number>;
  reset(): Promise<void>;
  close(): void;
  listen(handler: (command: Command) => void): void;
}
declare global {
  interface Window {
    orbit: Desktop;
  }
}
