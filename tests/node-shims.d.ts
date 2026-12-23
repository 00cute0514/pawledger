declare module "node:crypto" {
  export function createHash(algorithm: string): {
    update(data: string, encoding?: string): { digest(format: "hex"): string };
  };
}
declare module "node:fs" {
  export function existsSync(path: string | URL): boolean;
  export function readFileSync(path: string | URL, encoding: "utf8"): string;
}
