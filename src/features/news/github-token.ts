import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

/**
 * Signed identity of the workflow that publishes daily news. GitHub issues it
 * for a single run, so neither the repository nor the server keeps a password.
 * https://docs.github.com/actions/concepts/security/openid-connect
 */
const ISSUER = "https://token.actions.githubusercontent.com";
const REPOSITORY_ID = "1438504908";
// Only the workflow file as reviewed in main, started by hand or by API.
const WORKFLOW = /^Donteel\/Mesto\/\.github\/workflows\/publish-news\.yml@/i;
const MAIN = "refs/heads/main";
const LEEWAY = 60;

type SigningKey = JsonWebKey & { kid?: string };
type LoadKeys = () => Promise<SigningKey[]>;

function decode(part: string): Record<string, unknown> {
  const value: unknown = JSON.parse(
    Buffer.from(part, "base64url").toString("utf8"),
  );
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid token");
  return value as Record<string, unknown>;
}

async function loadGithubKeys(): Promise<SigningKey[]> {
  // The hosting network drops some outgoing connections.
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${ISSUER}/.well-known/jwks`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error("Signing keys unavailable");
      return ((await response.json()) as { keys: SigningKey[] }).keys;
    } catch (error) {
      if (attempt === 3) throw error;
    }
  }
}

/** False for a token that is not ours; throws only when the keys are unreachable. */
export async function isPublisherToken(
  token: string,
  audience: string,
  now = Date.now(),
  loadKeys: LoadKeys = loadGithubKeys,
): Promise<boolean> {
  const parts = token.split(".");
  if (parts.length !== 3 || token.length > 8192) return false;
  let kid: unknown;
  try {
    const header = decode(parts[0]);
    const claims = decode(parts[1]);
    const seconds = now / 1000;
    if (
      header.alg !== "RS256" ||
      typeof header.kid !== "string" ||
      claims.iss !== ISSUER ||
      claims.aud !== audience ||
      typeof claims.exp !== "number" ||
      claims.exp < seconds - LEEWAY ||
      typeof claims.nbf !== "number" ||
      claims.nbf > seconds + LEEWAY ||
      claims.repository_id !== REPOSITORY_ID ||
      claims.ref !== MAIN ||
      claims.event_name !== "workflow_dispatch" ||
      typeof claims.job_workflow_ref !== "string" ||
      !WORKFLOW.test(claims.job_workflow_ref) ||
      !claims.job_workflow_ref.endsWith(`@${MAIN}`)
    )
      return false;
    kid = header.kid;
  } catch {
    return false;
  }
  const key = (await loadKeys()).find((item) => item.kid === kid);
  if (!key) return false;
  try {
    return verify(
      "RSA-SHA256",
      Buffer.from(`${parts[0]}.${parts[1]}`),
      createPublicKey({ key, format: "jwk" }),
      Buffer.from(parts[2], "base64url"),
    );
  } catch {
    return false;
  }
}
