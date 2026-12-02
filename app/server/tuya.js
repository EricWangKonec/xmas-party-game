// 涂鸦云开发 OpenAPI（门锁相关）
// 签名：HMAC-SHA256(client_id + access_token + t + nonce + stringToSign, secret)，大写十六进制
// stringToSign = METHOD \n SHA256(body) \n (签名头，空) \n path?排好序的query
import { createCipheriv, createDecipheriv, createHash, createHmac, randomUUID } from 'node:crypto';

export const REGIONS = {
  us: { label: '美西 Western America', api: 'https://openapi.tuyaus.com' },
  ueaz: { label: '美东 Eastern America', api: 'https://openapi-ueaz.tuyaus.com' },
  eu: { label: '中欧 Central Europe', api: 'https://openapi.tuyaeu.com' },
  weaz: { label: '西欧 Western Europe', api: 'https://openapi-weaz.tuyaeu.com' },
  cn: { label: '中国 China', api: 'https://openapi.tuyacn.com' },
  in: { label: '印度 India', api: 'https://openapi.tuyain.com' },
};

export class TuyaError extends Error {
  constructor(msg, code) { super(msg); this.tuyaCode = code; }
}

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

function aesEcb(mode, key, data) {
  const bits = key.length * 8;
  if (![128, 192, 256].includes(bits)) throw new TuyaError(`AES 密钥长度不对（${key.length} 字节）`);
  const c = mode === 'enc' ? createCipheriv(`aes-${bits}-ecb`, key, null) : createDecipheriv(`aes-${bits}-ecb`, key, null);
  return Buffer.concat([c.update(data), c.final()]);
}
// 临时密码不能明文传：先取 ticket，用 Access Secret 解出 ticket_key 里的原始密钥，再用它加密密码
export function decryptTicketKey(ticketKeyHex, secret) {
  return aesEcb('dec', Buffer.from(secret, 'utf8'), Buffer.from(ticketKeyHex, 'hex')).toString('utf8');
}
export function encryptPassword(password, key) {
  return aesEcb('enc', Buffer.from(key, 'utf8'), Buffer.from(password, 'utf8')).toString('hex').toUpperCase();
}

export class TuyaClient {
  constructor({ accessId, accessSecret, endpoint }) {
    this.id = accessId; this.secret = accessSecret; this.base = endpoint.replace(/\/$/, '');
    this.token = null; this.tokenExp = 0;
  }

  sign(method, path, body, t, nonce, token = '') {
    const [p, q] = path.split('?');
    const query = q ? '?' + q.split('&').filter(Boolean).sort().join('&') : '';
    const toSign = [method, sha256(body ?? ''), '', p + query].join('\n');
    return createHmac('sha256', this.secret).update(this.id + token + t + nonce + toSign).digest('hex').toUpperCase();
  }

  async raw(method, path, body, withToken = true) {
    const token = withToken ? await this.getToken() : '';
    const t = String(Date.now()), nonce = randomUUID();
    const payload = body === undefined ? '' : JSON.stringify(body);
    const headers = {
      client_id: this.id, t, nonce, sign_method: 'HMAC-SHA256',
      sign: this.sign(method, path, payload, t, nonce, token),
      'Content-Type': 'application/json',
    };
    if (token) headers.access_token = token;
    const res = await fetch(this.base + path, { method, headers, body: payload || undefined, signal: AbortSignal.timeout(10000) });
    const data = await res.json().catch(() => null);
    if (!data) throw new TuyaError(`HTTP ${res.status}`);
    return data;
  }

  async getToken(force = false) {
    if (!force && this.token && Date.now() < this.tokenExp) return this.token;
    const data = await this.raw('GET', '/v1.0/token?grant_type=1', undefined, false);
    if (!data.success) throw new TuyaError(`取 token 失败：${data.msg ?? data.code}`, data.code);
    this.token = data.result.access_token;
    this.tokenExp = Date.now() + (data.result.expire_time - 60) * 1000;
    return this.token;
  }

  async req(method, path, body) {
    let data = await this.raw(method, path, body);
    // token 失效（1010/1011）→ 重取一次
    if (!data.success && [1010, 1011].includes(Number(data.code))) { await this.getToken(true); data = await this.raw(method, path, body); }
    if (!data.success) throw new TuyaError(`${data.msg ?? '请求失败'}（${data.code}）`, data.code);
    return data.result;
  }

  device(id) { return this.req('GET', `/v1.0/devices/${id}`); }

  async createTempPassword(deviceId, { name, password, effective, invalid }) {
    const tk = await this.req('POST', `/v1.0/devices/${deviceId}/door-lock/password-ticket`);
    const key = decryptTicketKey(tk.ticket_key, this.secret);
    const r = await this.req('POST', `/v1.0/devices/${deviceId}/door-lock/temp-password`, {
      name, password: encryptPassword(password, key), password_type: 'ticket', ticket_id: tk.ticket_id,
      effective_time: Math.floor(effective / 1000), invalid_time: Math.floor(invalid / 1000),
      type: 0, // 0 = 有效期内可多次使用；1 = 一次性
    });
    return r.id;
  }
  tempPassword(deviceId, pwdId) { return this.req('GET', `/v1.0/devices/${deviceId}/door-lock/temp-password/${pwdId}`); }
  async tempPasswords(deviceId) {
    const r = await this.req('GET', `/v1.0/devices/${deviceId}/door-lock/temp-passwords?valid=true`);
    return Array.isArray(r) ? r : (r?.list ?? r?.passwords ?? []);
  }
  deleteTempPassword(deviceId, pwdId) { return this.req('DELETE', `/v1.0/devices/${deviceId}/door-lock/temp-passwords/${pwdId}`); }

  // 开门日志；v1.0 / v1.1 路径不同型号略有差异，先试 v1.0，不行再试 v1.1
  async openLogs(deviceId, startMs, endMs, page = 1, size = 50) {
    const q = `page_no=${page}&page_size=${size}&start_time=${startMs}&end_time=${endMs}`;
    try {
      return await this.req('GET', `/v1.0/devices/${deviceId}/door-lock/open-logs?${q}`);
    } catch (e) {
      try { return await this.req('GET', `/v1.1/devices/${deviceId}/door-lock/open-logs?${q}&show_media_info=false`); } catch { throw e; }
    }
  }
}

// 各种日志/推送的格式统一成 { code, value, at }
export function normalizeLog(l) {
  const st = Array.isArray(l.status) ? l.status[0] : l.status;
  const code = st?.code ?? l.code ?? l.dp_code ?? l.unlock_name ?? '';
  const value = st?.value ?? l.value ?? l.dp_value ?? l.unlock_id ?? '';
  let at = Number(l.update_time ?? l.gmt_create ?? l.event_time ?? l.time ?? st?.t ?? 0);
  if (at && at < 1e12) at *= 1000; // 有的是秒
  return { code: String(code), value: value === null ? '' : String(value), at };
}
