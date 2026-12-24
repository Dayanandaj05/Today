import { useEffect, useState } from 'react'
import { db } from '../db/db'
import type { Scan } from '../engine/types'
import { loadPhoto, toBlob } from '../lib/images'
import { num, t } from '../lib/i18n'
import { PhotoButtons } from '../ui/draft'
import { Busy, Button, Choice, Note, Screen, Section, Toggle, useToast } from '../ui/kit'
import { useApp } from '../ui/store'
import { readProportions, readUndertone } from '../vision/client'

const sure = (c: number) => (c >= 1 ? t('set by you') : c >= 0.55 ? t('fairly sure') : c >= 0.3 ? t('a rough guess') : t('not sure at all'))
export function ScanScreen() {
  const { profile } = useApp(), notify = useToast(), scan = profile.scan, [busy, setBusy] = useState<'body' | 'face' | null>(null), [error, setError] = useState<string | null>(null), [shots, setShots] = useState<{ id: string; url: string }[]>([]), [tick, setTick] = useState(0)
  const ids = [`scan-body-${profile.id}`, `scan-face-${profile.id}`]
  useEffect(() => {
    let urls: { id: string; url: string }[] = [], live = true
    void db.images.bulkGet(ids).then((r) => { urls = r.filter((x) => !!x).map((x) => ({ id: x.id, url: URL.createObjectURL(x.blob) })); if (live) setShots(urls) })
    return () => { live = false; urls.forEach((u) => URL.revokeObjectURL(u.url)) }
  }, [profile.id, tick]) // eslint-disable-line react-hooks/exhaustive-deps
  const set = (p: Partial<Scan>) => db.profiles.update(profile.id, { scan: { ...scan, at: Date.now(), ...p } })
  const read = async (kind: 'body' | 'face', [f]: File[]) => {
    setBusy(kind); setError(null)
    try {
      const photo = await loadPhoto(f!)
      if (kind === 'body') { const proportion = await readProportions(photo); if (!proportion) throw new Error('none'); await set({ proportion }) }
      else { const undertone = await readUndertone(photo); if (!undertone) throw new Error('none'); await set({ undertone }) }
      await db.images.put({ id: ids[kind === 'body' ? 0 : 1]!, profileId: profile.id, blob: await toBlob(photo, 'image/webp', 0.7) })
      setTick((n) => n + 1)
    } catch (e) { setError((e as Error).message === 'none' ? (kind === 'body' ? t('Could not find a whole person in this photo. Try again from further away, or choose below.') : t('Could not find a face in this photo. Try again in daylight, or choose below.')) : t('Photo tools could not load. Choose below instead.')) } finally { setBusy(null) }
  }
  const drop = async () => { const old = (await db.images.bulkGet(ids)).filter((x) => !!x); await db.images.bulkDelete(ids); setTick((n) => n + 1); notify(t('Photos deleted. Your results stay.'), async () => { await db.images.bulkPut(old); setTick((n) => n + 1) }) }
  return (
    <Screen title={t('Profile scan')} back>
      <p className="text-wash">{t('Entirely optional. It gently reorders outfits that already work and never rules anything out. Photos are read on this device and are not uploaded.')}</p>
      {error && <div className="mt-4"><Note tone="error">{error}</Note></div>}
      {shots.length > 0 && <Section title={t('Your scan photos')}><div className="flex gap-3">{shots.map((s) => <img key={s.id} src={s.url} alt={s.id.startsWith('scan-body') ? t('Full-body photo') : t('Face photo')} className="h-32 rounded-plate object-contain" />)}</div><p className="mt-3">{t('Almi does not need these any more. Delete them and keep just the results?')}</p><Button kind="primary" className="mt-3" onClick={() => void drop()}>{t('Delete photos, keep results')}</Button></Section>}
      <Section title={t('Proportions')} hint={t('Stand facing the camera with your whole body in view, arms a little away from your sides, in clothes that show where your legs start.')}>
        {busy === 'body' ? <Busy label={t('Reading the photo')} /> : <PhotoButtons onFiles={(f) => void read('body', f)} />}
        <div className="mt-5"><Choice label={scan?.proportion ? t('Result, {sure}', { sure: sure(scan.proportion.confidence) }) : t('Or choose yourself')} value={scan?.proportion?.value} onChange={(value) => void set({ proportion: { value, confidence: 1 } })} options={[{ id: 'longer-legs', label: t('Longer legs') }, { id: 'balanced', label: t('Even') }, { id: 'longer-torso', label: t('Longer torso') }]} /></div>
        <p className="small mt-2 text-wash">{t('Slightly favours either contrast between top and bottom, or close tones.')}</p>
      </Section>
      <Section title={t('Undertone')} hint={t('Face a window in daylight with no strong colour nearby. Artificial light makes this less reliable.')}>
        {busy === 'face' ? <Busy label={t('Reading the photo')} /> : <PhotoButtons onFiles={(f) => void read('face', f)} />}
        <div className="mt-5"><Choice label={scan?.undertone ? t('Result, {sure}', { sure: sure(scan.undertone.confidence) }) : t('Or choose yourself')} value={scan?.undertone?.value} onChange={(value) => void set({ undertone: { value, confidence: 1 } })} options={[{ id: 'warm', label: t('Warm') }, { id: 'neutral', label: t('Neutral') }, { id: 'cool', label: t('Cool') }]} /></div>
        <p className="small mt-2 text-wash">{t('Slightly favours warm or cool tops. Every colour stays available to you.')}</p>
      </Section>
      {scan && <Section title={t('Use')}><Toggle label={t('Use this when ranking')} hint={t('It can move a score by {n}% at most.', { n: num(3) })} checked onChange={async () => { await db.profiles.update(profile.id, { scan: undefined }); await db.images.bulkDelete(ids); setTick((n) => n + 1); notify(t('Scan removed'), () => db.profiles.update(profile.id, { scan })) }} /></Section>}
    </Screen>
  )
}
