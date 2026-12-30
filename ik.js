// Two-bone IK analitik: bahu-siku-pergelangan atau pinggul-lutut-mata kaki. Sudut sendi tengah dari aturan kosinus, lalu seluruh anggota diputar ke sasaran.
// Putaran ujungnya (telapak) dipertahankan. bobot 0..1 mencampur dengan gerak asli. Dekat jangkauan penuh panjangnya melunak, jadi siku dan lutut tidak menyentak lurus.
import { Quaternion, Vector3 } from 'three';

const A = new Vector3(), B = new Vector3(), C = new Vector3(), u = new Vector3(), v = new Vector3(), poros = new Vector3(), arah = new Vector3(), q = new Quaternion(), qi = new Quaternion(), qu = new Quaternion(), a0 = new Quaternion(), b0 = new Quaternion(), c0 = new Quaternion();
const jepit = (x) => Math.min(1, Math.max(-1, x));
function putar(tulang, dunia) { tulang.parent.getWorldQuaternion(qi); tulang.quaternion.premultiply(q.copy(qi).invert().multiply(dunia).multiply(qi)); tulang.updateWorldMatrix(false, true); }

export function lunak(L, penuh) { const batas = penuh * 0.93, sisa = penuh * 0.06; return L <= batas ? L : batas + sisa * (1 - Math.exp((batas - L) / sisa)); }
// kutub: arah siku atau lutut (dunia), hanya dipakai kalau sendinya sedang lurus.
export function jangkau(atas, tengah, ujung, sasaran, bobot = 1, kutub = null) {
  if (bobot <= 0.001) return 0;
  atas.updateWorldMatrix(true, true); A.setFromMatrixPosition(atas.matrixWorld); B.setFromMatrixPosition(tengah.matrixWorld); C.setFromMatrixPosition(ujung.matrixWorld);
  a0.copy(atas.quaternion); b0.copy(tengah.quaternion); ujung.getWorldQuaternion(c0);
  const la = A.distanceTo(B), lb = B.distanceTo(C), L = Math.max(Math.abs(la - lb) * 1.02 + 1e-4, lunak(A.distanceTo(sasaran), la + lb)), kini = Math.acos(jepit((la * la + lb * lb - A.distanceToSquared(C)) / (2 * la * lb))), mau = Math.acos(jepit((la * la + lb * lb - L * L) / (2 * la * lb)));
  u.subVectors(B, A); v.subVectors(C, B); poros.crossVectors(u, v); if (poros.lengthSq() < 1e-8 * la * lb) poros.crossVectors(u, kutub ?? arah.set(0, 0, 1)).negate(); poros.normalize();
  putar(tengah, qu.setFromAxisAngle(poros, kini - mau)); C.setFromMatrixPosition(ujung.matrixWorld);
  putar(atas, qu.setFromUnitVectors(u.subVectors(C, A).normalize(), v.subVectors(sasaran, A).normalize()));
  if (bobot < 1) { atas.quaternion.slerpQuaternions(a0, qu.copy(atas.quaternion), bobot); tengah.quaternion.slerpQuaternions(b0, qu.copy(tengah.quaternion), bobot); atas.updateWorldMatrix(false, true); }
  ujung.parent.getWorldQuaternion(qi); ujung.quaternion.copy(qi.invert().multiply(c0)); ujung.updateWorldMatrix(false, true);
  return C.setFromMatrixPosition(ujung.matrixWorld).distanceTo(sasaran);
}
