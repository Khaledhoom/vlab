// A stand-in for Cloudflare Access in tests: an RSA key pair, its public certs, and signed Access tokens.
import { generateKeyPairSync, createSign } from 'node:crypto';
export const TEAM = 'vlab-test', AUD = 'aud-0123456789abcdef';
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const { privateKey: otherKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
export const CERTS = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1', alg: 'RS256', use: 'sig' }] };
const b64u = o => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url');
export function token(email, o = {}) {        // o: { aud, iss, exp, key: 'other', alg }
  const now = Math.floor(Date.now() / 1000);
  const head = b64u({ alg: o.alg || 'RS256', kid: 'k1', typ: 'JWT' });
  const claims = b64u({ aud: [o.aud || AUD], email, exp: o.exp ?? now + 3600, iat: now, nbf: now, iss: o.iss || `https://${TEAM}.cloudflareaccess.com`, type: 'app', sub: 'u-' + email });
  const s = createSign('RSA-SHA256'); s.update(`${head}.${claims}`);
  return `${head}.${claims}.${s.sign(o.key === 'other' ? otherKey : privateKey).toString('base64url')}`;
}
export const isCerts = url => String(url) === `https://${TEAM}.cloudflareaccess.com/cdn-cgi/access/certs`;
