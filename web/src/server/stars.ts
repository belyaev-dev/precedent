import { REPO } from "../site";
import { env } from "./env";

const HOUR = 60 * 60 * 1000;
let known: { stars: number | null; at: number } | undefined;

// The repository's star count. GitHub allows few unauthenticated requests, so the count is kept in the database and
// one Worker instance an hour asks GitHub for it: the one whose update finds the row an hour old. Each instance then
// keeps what it read for an hour. A failed lookup keeps the last count, or shows none.
export async function repoStars() {
  if (known && Date.now() - known.at < HOUR) return known.stars;
  const now = Date.now();
  let stars: number | null = known?.stars ?? null;
  try {
    // Returns a row only to the instance that takes this hour's lookup.
    const mine = await env.DB.prepare(
      `insert into "repoStars" ("id", "stars", "checkedAt") values (1, null, ?1)
       on conflict ("id") do update set "checkedAt" = ?1 where "checkedAt" <= ?2 returning "stars"`,
    )
      .bind(now, now - HOUR)
      .first<{ stars: number | null }>();
    if (mine) {
      stars = mine.stars;
      const response = await fetch(REPO.replace("https://github.com/", "https://api.github.com/repos/"), {
        headers: { accept: "application/vnd.github+json", "user-agent": "precedents.dev" },
      });
      if (response.ok) {
        stars = ((await response.json()) as { stargazers_count: number }).stargazers_count;
        await env.DB.prepare(`update "repoStars" set "stars" = ?`).bind(stars).run();
      }
    } else {
      stars = (await env.DB.prepare(`select "stars" from "repoStars"`).first<{ stars: number | null }>())?.stars ?? null;
    }
  } catch {
    // Keep the last count.
  }
  known = { stars, at: now };
  return stars;
}
