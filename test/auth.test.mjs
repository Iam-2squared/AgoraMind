import {test} from 'node:test';
import assert from 'node:assert/strict';
import {codeMatches,sessionToken,sessionCookie,SESSION_SECONDS} from '../src/auth.mjs';
test('six digit code comparison fails closed',async()=>{
 assert.equal(await codeMatches('123456','123456'),true);
 assert.equal(await codeMatches('123455','123456'),false);
 assert.equal(await codeMatches('123456',undefined),false);
 assert.equal(await codeMatches('1234567','1234567'),false);
});
test('persistent cookie is opaque, secure, and not script readable',()=>{
 const token='a'.repeat(64),cookie=sessionCookie(token);
 assert.match(cookie,/HttpOnly; Secure; SameSite=Strict/);
 assert.match(cookie,new RegExp('Max-Age='+SESSION_SECONDS));
 assert.equal(sessionToken(new Request('https://example.com',{headers:{Cookie:cookie}})),token);
 assert.equal(sessionToken(new Request('https://example.com',{headers:{Cookie:'__Host-agoramind_session=123456'}})),null);
});
