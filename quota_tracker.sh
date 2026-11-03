import fs from "fs";
const dir = "/home/toxic/pens/olympus/products/kryptos/keypool";
if (!fs.existsSync(dir)) fs.mkdirSync(dir, {recursive:true});
fs.writeFileSync(dir+"/package.json", JSON.stringify({name:"@kryptos/keypool",version:"1.0.0",type:"module"},null,2));
fs.writeFileSync(dir+"/src/index.ts", `// estate-ops key-pool quota tracker — T2-2026-10-28
import {readFileSync, existsSync} from "fs";

type Provision = {provider: string; model: string; maxTokens: number; dailyUSD: number};
const loadProvision = (): Record<string, Provision> => {
  try {
    const m = JSON.parse(readFileSync("/home/toxic/.config/kryptos/quota.json","utf8"));
    return m.provisions ?? {};
  } catch { return {}; }
};
export const quotaProvision = loadProvision();
export const poolUsage = new Map<string, {dailyUSD: number; lastResetMs: number}>();

export const dailyResetMs = () => {
  const now = Date.now(); const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const d = new Date(new Date(now).toLocaleString("en-US",{timeZone:tz})); d.setHours(0,0,0,0);
  return d.getTime();
};

export const charge = (provider: string, model: string, inputTokens: number, outputTokens: number): {allowed: boolean; remainingUSD: number} => {
  const p = quotaProvision[\`\${provider}::\${model}\`] ?? quotaProvision["default"];
  if (!p) return {allowed:false, remainingUSD:0};
  const now = Date.now();
  const u = poolUsage.get(model) ?? {dailyUSD:0, lastResetMs:dailyResetMs()};
  if (u.lastResetMs !== dailyResetMs()) { u.dailyUSD=0; u.lastResetMs=dailyResetMs(); poolUsage.set(model,u); }
  const used = u.dailyUSD; const remaining = Math.max(0, p.dailyUSD - used);
  const allowed = remaining > 0 || used < p.dailyUSD;
  u.dailyUSD += inputTokens * p.maxTokens / 1000000 * 0.00015; // $0.15/M token input est.
  poolUsage.set(model,u);
  return {allowed, remaining: Math.max(0, remaining - inputTokens * p.maxTokens / 1000000 * 0.00015)};
};
`);
fs.writeFileSync(dir+"/tsconfig.json", JSON.stringify({compilerOptions:{target:"ES2022",module:"ESNext",strict:true},include:["src/**/*"]},null,2));
console.log("written");