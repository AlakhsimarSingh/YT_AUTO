// Writes a ready-to-paste posting kit for each episode:   npm run publish-kit
//   out/publish/<episode>.md  titles, description (with the AI disclosure and
//                             the book credit), pinned comment, hashtags, timing
import { mkdirSync, writeFileSync } from "node:fs";
import { compileEpisode } from "../src/director/episode";
import { episodes } from "../src/episodes";

const DISCLOSURE =
  "Voices are AI-generated (text-to-speech). Everything else, from the village to the score, is made in code by one person.";

mkdirSync("out/publish", { recursive: true });
for (const ep of episodes) {
  const c = compileEpisode(ep);
  const p = ep.publish;
  if (!p) {
    console.log(`${ep.id}: no publish notes yet, skipped`);
    continue;
  }
  const md = `# ${ep.id}: Willowmere, Part ${ep.part}: ${ep.title}

**Length:** ${c.seconds.toFixed(0)}s · **File:** out/${ep.id.toLowerCase()}.mp4

## Title (pick one; keep "Part ${ep.part}" visible)
${p.titles.map((t) => `- ${t} | Willowmere Part ${ep.part}`).join("\n")}

## Description
${p.titles[0]}

Part ${ep.part} of Willowmere, a small village with big secrets.
${p.source}

${DISCLOSURE}

${p.hashtags.join(" ")}

## Pinned comment
${p.pinned}

## Checklist
- [ ] Platform AI label switched on (YouTube: "altered or synthetic content"; Instagram: "AI info")
- [ ] Added to the "Willowmere, Season 1" playlist / series, in order
- [ ] Cover frame: the first frame (it's also the hook)
- [ ] Reply to the first comments within the first hour
`;
  writeFileSync(`out/publish/${ep.id}.md`, md);
  console.log(`${ep.id}: out/publish/${ep.id}.md`);
}
