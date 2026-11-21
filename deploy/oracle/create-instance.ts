// Keeps asking Oracle Cloud for the free ARM server until it gets one.
// Free Ampere capacity is often sold out; slots free up at random. This
// tries once a minute (gently: Oracle rate-limits), and stops the moment
// the server exists, printing its public address.
//
//   npx tsx deploy/oracle/create-instance.ts --check                 (test the key, find everything)
//   npx tsx deploy/oracle/create-instance.ts --ssh-key <file.pub>    (keep trying)
//   options: --ocpus 4 --memory 24 --disk 100 --every 60
//
// It needs an API key in ~/.oci/config (see deploy/oracle/README.md, step 1b).
// No Oracle tools to install: requests are signed here, per Oracle's
// "HTTP signature" scheme (RSA-SHA256 over the date, target, host and body).

import { createHash, createPrivateKey, createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { logEvent } from "../../pipeline/state";

const args = process.argv.slice(2);
const flag = (name: string, dflt?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};

// --- the API key (~/.oci/config, as the console gives it) -----------------------------------
const configPath = flag("config", join(homedir(), ".oci", "config"))!;
if (!existsSync(configPath)) {
  console.error(`No ${configPath}. Make an API key first: see deploy/oracle/README.md, step 1b.`);
  process.exit(1);
}
const cfg: Record<string, string> = {};
let inDefault = false;
for (const line of readFileSync(configPath, "utf8").split(/\r?\n/)) {
  const section = line.match(/^\s*\[(.+)\]\s*$/);
  if (section) inDefault = section[1] === (flag("profile") ?? "DEFAULT");
  const kv = line.match(/^\s*([a-z_]+)\s*=\s*(.+?)\s*$/);
  if (inDefault && kv) cfg[kv[1]] = kv[2];
}
for (const k of ["user", "fingerprint", "tenancy", "region", "key_file"]) {
  if (!cfg[k]) {
    console.error(`${configPath} has no "${k}" line. Paste the whole snippet the console showed when you added the API key.`);
    process.exit(1);
  }
}
const keyFile = cfg.key_file.replace(/^~/, homedir());
const key = createPrivateKey(readFileSync(keyFile, "utf8"));
const keyId = `${cfg.tenancy}/${cfg.user}/${cfg.fingerprint}`;

// --- signed requests ------------------------------------------------------------------------------
type Reply = { status: number; body: any; headers: Headers };
const call = async (method: "GET" | "POST", host: string, path: string, body?: unknown): Promise<Reply> => {
  const date = new Date().toUTCString();
  const headers: Record<string, string> = { date, host, accept: "application/json" };
  let signed = ["date", "(request-target)", "host"];
  let payload: string | undefined;
  if (body !== undefined) {
    payload = JSON.stringify(body);
    headers["content-type"] = "application/json";
    headers["content-length"] = String(Buffer.byteLength(payload));
    headers["x-content-sha256"] = createHash("sha256").update(payload).digest("base64");
    signed = [...signed, "content-length", "content-type", "x-content-sha256"];
  }
  const text = signed.map((h) => (h === "(request-target)" ? `(request-target): ${method.toLowerCase()} ${path}` : `${h}: ${headers[h]}`)).join("\n");
  const signature = createSign("RSA-SHA256").update(text).sign(key, "base64");
  headers.authorization = `Signature version="1",keyId="${keyId}",algorithm="rsa-sha256",headers="${signed.join(" ")}",signature="${signature}"`;
  const res = await fetch(`https://${host}${path}`, { method, headers, body: payload });
  const raw = await res.text();
  let parsed: unknown = raw;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // not JSON
  }
  return { status: res.status, body: parsed, headers: res.headers };
};
const iaas = `iaas.${cfg.region}.oraclecloud.com`;
const identity = `identity.${cfg.region}.oraclecloud.com`;
const q = (o: Record<string, string>) => `?${new URLSearchParams(o).toString()}`;
const need = (r: Reply, what: string) => {
  if (r.status >= 300) {
    const hint = r.status === 401 ? " (the API key isn't accepted: check the config snippet and key file)" : r.status === 404 ? " (not found, or no permission)" : "";
    throw new Error(`${what}: ${r.status} ${JSON.stringify(r.body).slice(0, 300)}${hint}`);
  }
  return r.body;
};

// --- find everything the form had ---------------------------------------------------------------------
const NAME = "willowmere";
const SHAPE = "VM.Standard.A1.Flex";
const compartment = cfg.tenancy; // the root compartment, as in the console form

const find = async () => {
  const ads = need(await call("GET", identity, `/20160918/availabilityDomains${q({ compartmentId: compartment })}`), "availability domains") as { name: string }[];
  const subnets = need(await call("GET", iaas, `/20160918/subnets${q({ compartmentId: compartment })}`), "subnets") as { id: string; displayName: string; prohibitPublicIpOnVnic: boolean }[];
  const subnet = subnets.find((s) => s.displayName === "public subnet-willowmere-vcn") ?? subnets.find((s) => !s.prohibitPublicIpOnVnic);
  if (!subnet) throw new Error("No public subnet. Create willowmere-vcn with the VCN wizard (\"Create VCN with Internet Connectivity\").");
  const images = need(
    await call("GET", iaas, `/20160918/images${q({ compartmentId: compartment, operatingSystem: "Canonical Ubuntu", operatingSystemVersion: "24.04", shape: SHAPE, sortBy: "TIMECREATED", sortOrder: "DESC" })}`),
    "images",
  ) as { id: string; displayName: string }[];
  const image = images.find((i) => !/Minimal/i.test(i.displayName));
  if (!image) throw new Error("No Ubuntu 24.04 image for the Ampere shape in this region.");
  const existing = (need(await call("GET", iaas, `/20160918/instances${q({ compartmentId: compartment, displayName: NAME })}`), "instances") as { id: string; lifecycleState: string }[]).filter(
    (i) => !["TERMINATED", "TERMINATING"].includes(i.lifecycleState),
  );
  return { ad: ads[0].name, subnet, image, existing };
};

const publicIp = async (instanceId: string) => {
  for (let i = 0; i < 30; i++) {
    const atts = need(await call("GET", iaas, `/20160918/vnicAttachments${q({ compartmentId: compartment, instanceId })}`), "vnic attachments") as { vnicId?: string; lifecycleState: string }[];
    const att = atts.find((a) => a.lifecycleState === "ATTACHED" && a.vnicId);
    if (att) {
      const vnic = need(await call("GET", iaas, `/20160918/vnics/${att.vnicId}`), "vnic") as { publicIp?: string };
      if (vnic.publicIp) return vnic.publicIp;
    }
    await sleep(10_000);
  }
  return null;
};

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stamp = () => new Date().toLocaleTimeString();

const main = async () => {
  const f = await find();
  console.log(`Key accepted. Region ${cfg.region}, ${f.ad}`);
  console.log(`  subnet: ${f.subnet.displayName}\n  image:  ${f.image.displayName}`);
  if (f.existing.length) {
    console.log(`\nThere's already an instance called "${NAME}" (${f.existing[0].lifecycleState}). Nothing to do.`);
    const ip = await publicIp(f.existing[0].id);
    if (ip) console.log(`Public IP: ${ip}`);
    return;
  }
  if (args.includes("--check")) return console.log("\nEverything is in place. Run again with --ssh-key <your .pub file> to start trying.");

  const sshFile = flag("ssh-key");
  if (!sshFile || !existsSync(sshFile)) {
    console.error("Give the public key you downloaded from the form: --ssh-key <path to the .pub file>");
    process.exit(1);
  }
  const ocpus = Number(flag("ocpus", "4"));
  const memory = Number(flag("memory", "24"));
  let every = Number(flag("every", "60")) * 1000;
  const launch = {
    displayName: NAME,
    compartmentId: compartment,
    availabilityDomain: f.ad,
    shape: SHAPE,
    shapeConfig: { ocpus, memoryInGBs: memory },
    sourceDetails: { sourceType: "image", imageId: f.image.id, bootVolumeSizeInGBs: Number(flag("disk", "100")) },
    createVnicDetails: { subnetId: f.subnet.id, assignPublicIp: true },
    metadata: { ssh_authorized_keys: readFileSync(sshFile, "utf8").trim() },
  };
  console.log(`\nTrying for ${ocpus} OCPU / ${memory} GB every ${every / 1000}s. Leave this window open (Ctrl+C stops it).`);
  for (let attempt = 1; ; attempt++) {
    const r = await call("POST", iaas, "/20160918/instances", launch);
    if (r.status === 200) {
      const inst = r.body as { id: string };
      console.log(`\n${stamp()}  Got it on try ${attempt}! The server is starting.`);
      logEvent("info", "Oracle server created: the free ARM machine is ours", {});
      const ip = await publicIp(inst.id);
      console.log(ip ? `Public IP: ${ip}` : "It's starting; find its public IP on the instance page in the console.");
      if (ip) logEvent("info", `Oracle server public IP: ${ip}`, {});
      return;
    }
    const msg = typeof r.body === "object" && r.body ? `${r.body.code}: ${r.body.message}` : String(r.body).slice(0, 200);
    const capacity = /capacity/i.test(msg);
    if (capacity || r.status === 429 || r.status >= 500) {
      // Busy or sold out: wait and go again. Each "slow down" also spaces out
      // every later try a little (up to 5 minutes), so it settles at a pace Oracle accepts.
      if (r.status === 429) every = Math.min(every * 1.5, 300_000);
      const wait = r.status === 429 ? every * 2 : every + Math.random() * 10_000;
      process.stdout.write(`${stamp()}  try ${attempt}: ${capacity ? "no capacity yet" : r.status === 429 ? "asked to slow down" : `Oracle error ${r.status}`} (next in ${Math.round(wait / 1000)}s)\n`);
      await sleep(wait);
      continue;
    }
    // Anything else won't fix itself by waiting (a wrong setting, a limit).
    console.error(`\nStopped: ${r.status} ${msg}`);
    if (/LimitExceeded/i.test(msg)) console.error("Your free ARM allowance is in use (4 OCPU / 24 GB in total). Delete other Ampere instances, or ask for less with --ocpus/--memory.");
    process.exit(1);
  }
};

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
