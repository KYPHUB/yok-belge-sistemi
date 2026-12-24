import 'server-only'
import crypto from 'node:crypto'
import { gizliAnahtariAl, INDIRME_SURESI_SN } from './ayarlar'

/**
 * Süreli, imzalı dosya bağlantıları. Bağlantı belge kimliği + son geçerlilik
 * zamanı + kip (indir/görüntüle) için HMAC-SHA256 ile imzalanır; değiştirilemez
 * ve süresi dolunca çalışmaz.
 */

type Kip = 'indir' | 'goster'

function imzala(belgeId: number, bitis: number, kip: Kip): string {
  return crypto
    .createHmac('sha256', gizliAnahtariAl())
    .update(`${belgeId}.${bitis}.${kip}`)
    .digest('base64url')
}

export function imzaliBaglanti(belgeId: number, kip: Kip, sureSn = INDIRME_SURESI_SN): string {
  const bitis = Math.floor(Date.now() / 1000) + sureSn
  return `/api/dosya/${belgeId}?k=${kip}&b=${bitis}&i=${imzala(belgeId, bitis, kip)}`
}

export function imzaDogrula(
  belgeId: number,
  kip: string | null,
  bitis: string | null,
  imza: string | null
): { gecerli: true; kip: Kip } | { gecerli: false; neden: string } {
  if ((kip !== 'indir' && kip !== 'goster') || !bitis || !imza)
    return { gecerli: false, neden: 'Eksik bağlantı.' }
  const b = Number(bitis)
  if (!Number.isFinite(b)) return { gecerli: false, neden: 'Geçersiz bağlantı.' }
  const beklenen = Buffer.from(imzala(belgeId, b, kip))
  const gelen = Buffer.from(imza)
  if (beklenen.length !== gelen.length || !crypto.timingSafeEqual(beklenen, gelen))
    return { gecerli: false, neden: 'Geçersiz bağlantı.' }
  if (b < Date.now() / 1000) return { gecerli: false, neden: 'Bağlantının süresi dolmuş.' }
  return { gecerli: true, kip }
}
