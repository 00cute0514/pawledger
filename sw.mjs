import { readdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";

const noticePackages = [
  {
    dir: "react",
    label: "React",
    url: "https://react.dev/",
  },
  {
    dir: "react-dom",
    label: "React DOM",
    url: "https://react.dev/",
  },
  {
    dir: "scheduler",
    label: "React Scheduler",
    url: "https://react.dev/",
  },
  {
    dir: "lucide-react",
    label: "Lucide Icons (with Feather predecessor notices)",
    url: "https://lucide.dev/license",
  },
  {
    dir: "@fontsource-variable/fraunces",
    label: "Fraunces Variable Font (SIL Open Font License 1.1)",
    url: "https://github.com/undercasetype/Fraunces",
  },
  {
    dir: "@fontsource-variable/dm-sans",
    label: "DM Sans Variable Font (SIL Open Font License 1.1)",
    url: "https://github.com/googlefonts/dm-fonts",
  },
];

function buildThirdPartyNotices() {
  const parts = [
    "PAWLEDGER THIRD-PARTY SOFTWARE AND FONT NOTICES",
    "===============================================",
    "",
    "PawLedger application source code is licensed under the MIT License (see LICENSE).",
    "Written documentation and narrative material are also available under CC BY 4.0:",
    "https://creativecommons.org/licenses/by/4.0/",
    "",
    "Historical cohort data credit: PetFinder.my and Google Cloud public tabular samples.",
    "External dataset records retain their original source terms and are not re-licensed under MIT.",
    "",
    "The production bundle ships the following third-party libraries and fonts.",
    "Each full copyright notice and license text below was collected directly from the installed packages.",
    "",
  ];

  for (const pkg of noticePackages) {
    const base = join("node_modules", pkg.dir);
    const metaPath = join(base, "package.json");
    const licensePath = join(base, "LICENSE");
    if (!existsSync(metaPath) || !existsSync(licensePath)) {
      throw new Error(`Missing package metadata or LICENSE for ${pkg.dir}`);
    }
    const meta = JSON.parse(readFileSync(metaPath, "utf8"));
    const licenseText = readFileSync(licensePath, "utf8")
      .replace(/\r\n/g, "\n")
      .trim();
    parts.push("------------------------------------------------------------------------");
    parts.push(`${pkg.label}`);
    parts.push(`Package: ${meta.name}@${meta.version}`);
    parts.push(`SPDX / Declared license: ${meta.license || "See text below"}`);
    parts.push(`Source: ${pkg.url}`);
    parts.push("------------------------------------------------------------------------");
    parts.push("");
    parts.push(licenseText);
    parts.push("");
  }

  const content = parts.join("\n").replace(/\r\n/g, "\n") + "\n";
  writeFileSync("dist/THIRD_PARTY_NOTICES.txt", content, "utf8");
}

buildThirdPartyNotices();

const files = [
  "index.html",
  "portrait.webp",
  "paw.svg",
  "THIRD_PARTY_NOTICES.txt",
  ...readdirSync("dist/assets")
    .sort()
    .map((name) => "assets/" + name),
];
const hash = createHash("sha256");
for (const file of files) hash.update(readFileSync("dist/" + file));
writeFileSync(
  "dist/sw.js",
  `const prefix='pawledger/'+self.registration.scope
const name=prefix+'${hash.digest("hex").slice(0, 12)}'
const files=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files))))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith(prefix)&&key.slice(prefix.length).length===12&&key!==name)await caches.delete(key)
 await clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const url=new URL(e.request.url)
 if(e.request.method!=='GET'||!url.href.startsWith(self.registration.scope))return
 const path=url.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html'
 if(files.includes(path))e.respondWith(caches.open(name).then(async c=>(await c.match(path))||fetch(e.request)))
})
`,
  "utf8",
);
