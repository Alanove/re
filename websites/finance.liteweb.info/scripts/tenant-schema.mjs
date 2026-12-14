import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const source = fs.readFileSync(
  path.resolve(here, "../../finance.alainhaddad.com/prisma/schema.prisma"),
  "utf8",
);
const optional = new Set(["User", "Session", "Account", "Verification"]);
const modelRe = /model (\w+) \{([\s\S]*?)\n\}/g;
const models = [];
for (const match of source.matchAll(modelRe)) {
  models.push({ name: match[1], body: match[2] });
}

function listName(name) {
  const lower = name[0].toLowerCase() + name.slice(1);
  if (lower.endsWith("y")) return `${lower.slice(0, -1)}ies`;
  if (lower.endsWith("s")) return `${lower}es`;
  return `${lower}s`;
}

const tenantLines = ["model Tenant {", "  id        String   @id @default(cuid())", "  name      String", "  createdAt DateTime @default(now())", "  updatedAt DateTime @updatedAt"];
let rewritten = "";
for (const model of models) {
  const relation = `TenantTo${model.name}`;
  const nullable = optional.has(model.name);
  const field = nullable
    ? `  tenantId String?\n  tenant   Tenant? @relation("${relation}", fields: [tenantId], references: [id], onDelete: Cascade)\n`
    : `  tenantId String\n  tenant   Tenant  @relation("${relation}", fields: [tenantId], references: [id], onDelete: Cascade)\n`;
  let body = model.body;
  if (body.includes("\n  @@")) body = body.replace("\n  @@", `\n${field}  @@`);
  else body = `${body}\n${field.trimEnd()}`;
  if (!body.includes("@@index([tenantId])")) body += "\n  @@index([tenantId])";
  rewritten += `model ${model.name} {${body}\n}\n\n`;
  tenantLines.push(`  ${listName(model.name)} ${model.name}[] @relation("${relation}")`);
}
tenantLines.push("}");

const header = source.slice(0, source.indexOf("model "));
const output = `${header}${tenantLines.join("\n")}\n\n${rewritten}`;
const target = path.resolve(here, "../prisma/schema.prisma");
fs.mkdirSync(path.dirname(target), { recursive: true });
fs.writeFileSync(target, output);
console.log(`wrote ${target}`);
