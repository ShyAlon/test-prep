import { createRemoteJWKSet, jwtVerify } from 'jose';

const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
export async function verifyFirebaseIdentity(token, projectId, keys = googleKeys) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ['RS256'], audience: projectId,
    issuer: `https://securetoken.google.com/${projectId}`,
    requiredClaims: ['exp', 'iat', 'auth_time', 'sub'],
  });
  const now = Math.floor(Date.now() / 1000);
  if (!payload.sub || payload.sub.length > 128 || payload.iat > now ||
      typeof payload.auth_time !== 'number' || payload.auth_time > now) throw new Error('Invalid identity');
  return {uid:payload.sub,admin:payload.admin===true};
}

export async function verifyFirebaseToken(token,projectId,keys=googleKeys) {
  return (await verifyFirebaseIdentity(token,projectId,keys)).uid;
}
