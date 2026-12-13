const owner = "AlZaabiXIV";
const ownerId = 128803802;
const repository = "sevt";

export function isFineGrainedToken(token) {
  return typeof token === "string" && /^github_pat_[A-Za-z0-9_]{20,245}$/.test(token);
}

export async function githubDeveloperAllowed(token, fetcher = fetch) {
  if (!isFineGrainedToken(token)) return false;
  const options = {
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "User-Agent": "SEVT-Developer-Access",
      "X-GitHub-Api-Version": "2026-03-10"
    },
    redirect: "error",
    signal: AbortSignal.timeout(5500)
  };
  const identity = await fetcher("https://api.github.com/user", options);
  if (identity.status === 429 || identity.status >= 500) throw new Error("GitHub unavailable");
  if (!identity.ok || (await identity.json()).id !== ownerId) return false;
  const result = await fetcher(`https://api.github.com/repos/${owner}/${repository}/collaborators/${owner}/permission`, options);
  if (result.status === 429 || result.status >= 500) throw new Error("GitHub unavailable");
  if (!result.ok) return false;
  const permission = await result.json();
  return permission.permission === "admin" && permission.user?.id === ownerId;
}
