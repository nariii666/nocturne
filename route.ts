import { NextResponse } from "next/server";
import crypto from "crypto";

// Apple Music developer tokens are JWTs signed with your MusicKit private key.
// This endpoint signs the token on the server so the private key never reaches
// the browser. Never commit your .env.local file.
export async function GET() {
  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const privateKey = process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!teamId || !keyId || !privateKey) {
    return NextResponse.json({ error: "Apple Music credentials are not configured." }, { status: 503 });
  }

  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = encode({ alg: "ES256", kid: keyId });
  const payload = encode({ iss: teamId, iat: now, exp: now + 60 * 60 * 24 * 30 });
  const unsigned = `${header}.${payload}`;
  const signer = crypto.createSign("SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign({ key: privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url");
  return NextResponse.json({ token: `${unsigned}.${signature}` });
}