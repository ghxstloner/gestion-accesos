// Recorrido real del ciclo de vida del SGA contra la API, con segregación de roles
// y datos ficticios. Registra cada paso (HTTP + resultado) como evidencia reproducible.
import fs from 'node:fs';
const API = 'http://localhost:4000/api/v1';
const OUT = process.argv[2];
const log = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rec = (actor, step, res, note = '', body) => {
  log.push({ t: new Date().toISOString(), actor, step, http: res.status, note });
  console.log(`${res.status}\t${actor}\t${step}\t${note}`);
  if (res.status >= 400 && body) console.log('   ', JSON.stringify(body).slice(0, 300));
};
async function call(method, path, token, body) {
  await sleep(650);
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  let j = null; try { j = await res.json(); } catch {}
  return [res, j];
}
let nLogins = 0;
const login = async (label, doc) => {
  if (nLogins++ > 0) await sleep(13000);
  const [r, j] = await call('POST', '/auth/login', null, { documentType: 'NATIONAL_ID', documentNumber: doc, password: 'Demo1234!' });
  rec(label, 'inicio de sesión', r, '', j);
  return j?.accessToken;
};
const A = {
  sol: 'Solicitante (Admin. empresa Contratista Delta)',
  rec: 'Receptor documental (AITSA)',
  ges: 'Gestor de documentos de acceso (AITSA)',
  emi: 'Emisor de carnés (AITSA)',
  adm: 'Administrador general',
  otra: 'Admin. de OTRA empresa',
};

const tSol = await login(A.sol, '2-567-890');
let [r, j] = await call('GET', '/catalogs/REQUEST_TYPE', tSol);
const rt = (j.items ?? j).find((x) => x.code === 'TEMPORARY_PERSON');
rec(A.sol, 'consulta catálogo de tipos', r, `tipo=${rt?.code}`);
[r, j] = await call('GET', '/authorized-signers?pageSize=50', tSol);
const signer = (j.items ?? j)[0];
rec(A.sol, 'consulta firmantes autorizados de su empresa', r, `firmante=${signer?.fullName ?? signer?.id?.slice(0, 8)}`);

const d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
[r, j] = await call('POST', '/requests', tSol, {
  requestTypeId: rt.id, authorizedSignerId: signer?.id,
  reason: 'EVIDENCIA TAR-1252 - permiso temporal para técnico de mantenimiento (datos ficticios)',
  validFrom: d(1), validUntil: d(3), scheduleFrom: '08:00', scheduleUntil: '17:00',
  participants: [{ fullNameSnapshot: 'Persona Ficticia Evidencia', identificationSnapshot: '8-000-0001', identificationTypeCode: 'NATIONAL_ID', role: 'PRIMARY', positionSnapshot: 'Técnico', companyNameSnapshot: 'Contratista Delta' }],
}, j);
const id = j?.id;
rec(A.sol, 'crea solicitud en borrador', r, `estado=${j?.status}`, j);
fs.writeFileSync(OUT + '/request-id.txt', String(id));

const tr = async (actor, tok, transition, extra = {}) => {
  const [rr, jj] = await call('POST', `/requests/${id}/transition`, tok, { transition, ...extra });
  rec(actor, `transición "${transition}"`, rr, `estado=${jj?.status ?? '-'} folio=${jj?.requestNumber ?? '-'}`, jj);
  return jj;
};
const task = async (actor, tok) => {
  const [rr, jj] = await call('GET', `/reviews/by-request/${id}`, tok);
  const open = (Array.isArray(jj) ? jj : jj?.items ?? []).filter((t) => !['COMPLETED', 'CANCELLED', 'DONE', 'CLOSED'].includes(t.status));
  rec(actor, 'consulta su bandeja (tareas de la solicitud)', rr, open.map((t) => `${t.taskType}:${t.status}`).join(', '), jj);
  return open[open.length - 1];
};
const review = async (actor, tok, t, action, extra = {}) => {
  const [rr, jj] = await call('POST', `/reviews/${t.id}/${action}`, tok, { comment: null, reasonCode: null, ...extra });
  rec(actor, `decisión de revisión "${action}"`, rr, `tarea=${jj?.status ?? '-'}`, jj);
  return jj;
};

await tr(A.sol, tSol, 'submit');

const tRec = await login(A.rec, '8-789-012');
await tr(A.rec, tRec, 'advance_to_document_review');
await tr(A.rec, tRec, 'return', { comment: 'Devolución de prueba: documento de identidad ilegible', reasonCode: 'INCOMPLETE_DOCS' });
await tr(A.sol, tSol, 'resubmit');
await tr(A.rec, tRec, 'advance_to_document_review');
await tr(A.rec, tRec, 'approve_documents', { comment: 'Documentación conforme' });
const tGes = await login(A.ges, '8-890-123');
await tr(A.ges, tGes, 'advance_to_final');
await tr(A.rec + ' — CONTROL NEGATIVO', tRec, 'approve_final', { comment: 'El receptor intenta la aprobación final' });
await tr(A.sol + ' — CONTROL NEGATIVO', tSol, 'approve_final', { comment: 'La empresa intenta aprobar su propia solicitud' });
await tr(A.ges, tGes, 'approve_final', { comment: 'Aprobación final' });
[r, j] = await call('GET', `/requests/${id}`, tGes);
rec(A.ges, 'consulta solicitud', r, `estado=${j?.status} folio=${j?.requestNumber}`);
fs.writeFileSync(OUT + '/request.json', JSON.stringify(j, null, 2));

const tEmi = await login(A.emi, '8-901-234');
[r, j] = await call('POST', '/credentials', tEmi, { requestId: id, credentialType: 'TEMPORARY_PERSON_PASS' });
const cid = j?.id;
rec(A.emi, 'crea credencial', r, `credencial=${j?.credentialNumber ?? '-'} estado=${j?.status ?? '-'}`, j);
if (cid) {
  for (const x of ['start_production', 'mark_ready']) {
    const extra = x === 'mark_ready' ? { pickupScheduledAt: new Date(Date.now() + 864e5).toISOString(), pickupLocation: 'Oficina de Carnés, Terminal 1' } : {};
    const [rr, jj] = await call('POST', `/credentials/${cid}/transition`, tEmi, { transition: x, ...extra });
    rec(A.emi, `credencial "${x}"`, rr, `estado=${jj?.status ?? '-'}`, jj);
  }
  const [rr, jj] = await call('POST', `/credentials/${cid}/deliver`, tEmi, { receivedByName: 'Persona Ficticia Evidencia', receivedByIdentification: '8-000-0001' });
  rec(A.emi, 'registra entrega (receptor, documento, fecha/hora)', rr, `estado=${jj?.status ?? '-'}`, jj);
}

const tAdm = await login(A.adm, '8-234-567');
[r, j] = await call('GET', `/requests/${id}/events`, tAdm);
const evs = Array.isArray(j) ? j : j?.items ?? [];
rec(A.adm, 'historial de la solicitud', r, `${evs.length} eventos: ${evs.map((e) => e.toStatus).join(' → ')}`);
fs.writeFileSync(OUT + '/events.json', JSON.stringify(evs, null, 2));
[r, j] = await call('GET', `/audit/query?aggregateId=${id}&pageSize=100`, tAdm);
rec(A.adm, 'consulta auditoría de la solicitud', r, `${(j?.items ?? []).length} eventos: ${(j?.items ?? []).map((e) => e.action).reverse().join(', ')}`, j);
fs.writeFileSync(OUT + '/audit.json', JSON.stringify(j, null, 2));

const tOtra = await login(A.otra, '4-345-678');
[r, j] = await call('GET', `/requests/${id}`, tOtra);
rec(A.otra, 'CONTROL NEGATIVO: intenta leer la solicitud ajena', r, r.status >= 400 ? 'DENEGADO (esperado)' : 'PERMITIDO (falla)');
if (cid) {
  [r, j] = await call('GET', `/credentials/${cid}`, tOtra);
  rec(A.otra, 'CONTROL NEGATIVO: intenta leer la credencial ajena', r, r.status >= 400 ? 'DENEGADO (esperado)' : 'PERMITIDO (falla)');
}
[r, j] = await call('POST', '/requests', tAdm, { requestTypeId: rt.id, reason: 'x' });
rec(A.adm, 'CONTROL NEGATIVO: admin general intenta crear en nombre de empresa', r, r.status === 403 ? 'DENEGADO (segregación de funciones)' : 'inesperado');
[r, j] = await call('GET', `/requests/${id}`, null);
rec('Anónimo', 'CONTROL NEGATIVO: acceso sin credenciales', r, r.status === 401 ? 'DENEGADO (esperado)' : 'inesperado');
fs.writeFileSync(OUT + '/lifecycle-log.json', JSON.stringify(log, null, 2));
