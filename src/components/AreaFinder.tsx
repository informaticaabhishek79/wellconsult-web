import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Phone, Navigation, Siren, Ambulance, Building2, Pill, Stethoscope, Star, Clock, Loader2, Search, X, Globe } from 'lucide-react';
import { api } from '../api';

type Place = { id: string; name: string; address: string; phone: string | null; rating: number | null; reviews: number; open_now: boolean | null; website: string | null; maps_url: string | null; distance_km: number | null };
type Area = { place_id: string; name: string; address: string; postal_code: string | null; lat: number; lng: number };


/* ── Google Places (New), called from the browser with the website-restricted key ── */
const GKEY: string = (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '';
const PLACES = 'https://places.googleapis.com/v1';
const PLACE_FIELDS = ['id','displayName','formattedAddress','nationalPhoneNumber','internationalPhoneNumber','rating','userRatingCount','googleMapsUri','websiteUri','currentOpeningHours.openNow','location','types','businessStatus'].map(f => `places.${f}`).join(',');
const DENTAL = /dent|orthodont|endodont|oral\s*surg|maxillofacial/i;

async function google(path: string, body: any | null, fieldMask: string, method: 'GET' | 'POST' = 'POST') {
  if (!GKEY) throw new Error('Area search is not configured yet.');
  const res = await fetch(`${PLACES}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GKEY, 'X-Goog-FieldMask': fieldMask },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json: any = await res.json().catch(() => ({}));
  if (!res.ok) { console.warn('Google Places error', res.status, json?.error?.message); throw new Error('Could not load places right now.'); }
  return json;
}

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(h)) * 10) / 10;
}

function shape(list: any[] | undefined, center: { lat: number; lng: number }, maxKm = 999): Place[] {
  return (list || [])
    .filter(p => p.businessStatus !== 'CLOSED_PERMANENTLY')
    .filter(p => !(p.types || []).some((t: string) => t === 'dentist' || t === 'dental_clinic') && !DENTAL.test(p.displayName?.text || ''))
    .map(p => ({
      id: p.id, name: p.displayName?.text, address: p.formattedAddress,
      phone: p.nationalPhoneNumber || p.internationalPhoneNumber || null,
      rating: p.rating ?? null, reviews: p.userRatingCount ?? 0,
      open_now: p.currentOpeningHours?.openNow ?? null,
      website: p.websiteUri || null, maps_url: p.googleMapsUri || null,
      distance_km: p.location ? km(center, { lat: p.location.latitude, lng: p.location.longitude }) : null,
    }))
    .filter(p => p.distance_km == null || p.distance_km <= maxKm)
    .sort((a, b) => (a.distance_km ?? 99) - (b.distance_km ?? 99));
}

const EMERGENCY: Record<string, { label: string; number: string }[]> = {
  IN: [
    { label: 'National emergency', number: '112' }, { label: 'Ambulance', number: '108' },
    { label: 'Ambulance (pregnancy & child)', number: '102' }, { label: 'Police', number: '100' },
    { label: 'Fire', number: '101' }, { label: 'Women helpline', number: '1091' },
    { label: 'Child helpline', number: '1098' }, { label: 'Mental health (Tele-MANAS)', number: '14416' },
  ],
  US: [{ label: 'Emergency', number: '911' }, { label: 'Suicide & crisis line', number: '988' }],
  CA: [{ label: 'Emergency', number: '911' }],
  GB: [{ label: 'Emergency', number: '999' }, { label: 'NHS non-emergency', number: '111' }],
  AU: [{ label: 'Emergency', number: '000' }],
  AE: [{ label: 'Ambulance', number: '998' }, { label: 'Police', number: '999' }],
};

async function loadNearby(lat: number, lng: number, city: string, country: string) {
  const center = { lat, lng };
  const circle = (radius: number) => ({ circle: { center: { latitude: lat, longitude: lng }, radius } });
  const nearby = (types: string[], radius: number, exclude: string[] = []) =>
    google('/places:searchNearby', { includedTypes: types, excludedTypes: exclude, maxResultCount: 20, rankPreference: 'DISTANCE', locationRestriction: circle(radius) }, PLACE_FIELDS);
  const text = (q: string, radius: number) =>
    google('/places:searchText', { textQuery: q, pageSize: 15, locationBias: circle(radius) }, PLACE_FIELDS);
  const settle = async <T,>(p: Promise<T>) => { try { return await p; } catch { return null; } };

  const [h, t, a, c, docs] = await Promise.all([
    settle(nearby(['hospital'], 6000, ['dental_clinic', 'dentist'])),
    settle(text(`trauma centre emergency hospital near ${city}`, 15000)),
    settle(text(`ambulance service ${city}`, 15000)),
    settle(nearby(['pharmacy', 'drugstore'], 3000)),
    settle(api.get('/doctors', { params: { limit: 100 } }).then(r => r.data?.data || [])),
  ]);
  if (!h && !t && !a && !c) throw new Error('Could not load places right now.');

  const cityL = city.toLowerCase();
  const doctors = ((docs as any[]) || []).filter(d =>
    (!cityL || String(d.city || '').toLowerCase().includes(cityL)) &&
    !DENTAL.test(`${d.specialization || ''}`) && !/\b(BDS|MDS)\b/i.test(`${d.degree || ''}`));

  return {
    emergency_numbers: EMERGENCY[country] || [{ label: 'Emergency', number: '112' }],
    hospitals: h ? shape((h as any).places, center) : null,
    trauma_centres: t ? shape((t as any).places, center, 25) : null,
    ambulances: a ? shape((a as any).places, center, 25) : null,
    chemists: c ? shape((c as any).places, center) : null,
    doctors,
  };
}

const newSession = () => (crypto as any).randomUUID?.() || `${Date.now()}${Math.random().toString(16).slice(2)}`;

const sel: any = { width:'100%', padding:'12px 14px', borderRadius:12, border:'1px solid #E2E8F0', fontSize:14.5, background:'#fff', color:'#0F1F4B', outline:'none', appearance:'auto' };
const lbl: any = { fontSize:12.5, fontWeight:700, color:'#64748B', marginBottom:6, display:'block', textTransform:'uppercase', letterSpacing:'.04em' };

const CSS = `
.af-sel{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
.af-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}
.af-em{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}
.af-tab{padding:9px 16px;border-radius:999px;border:1px solid #E2E8F0;background:#fff;font-size:14px;font-weight:600;color:#3B4A6B;cursor:pointer;display:inline-flex;align-items:center;gap:7px;white-space:nowrap}
.af-tab.on{background:#0F1F4B;color:#fff;border-color:#0F1F4B}
@media (max-width:900px){.af-sel{grid-template-columns:1fr 1fr}}
@media (max-width:520px){.af-sel{grid-template-columns:1fr}}
`;

function PlaceCard({ p, accent }: { p: Place; accent: string }) {
  return (
    <div style={{ background:'#fff', border:'1px solid #E6ECF5', borderRadius:16, padding:16, boxShadow:'0 2px 10px rgba(30,64,120,.05)', display:'flex', flexDirection:'column', gap:8 }}>
      <div style={{ display:'flex', justifyContent:'space-between', gap:10 }}>
        <div style={{ fontSize:15.5, fontWeight:800, color:'#0F1F4B', lineHeight:1.3 }}>{p.name}</div>
        {p.distance_km != null && <span style={{ fontSize:12, fontWeight:700, color: accent, whiteSpace:'nowrap' }}>{p.distance_km} km</span>}
      </div>
      <div style={{ fontSize:13, color:'#64748B', display:'flex', gap:6 }}><MapPin size={14} style={{ flexShrink:0, marginTop:2 }} />{p.address}</div>
      <div style={{ display:'flex', gap:12, flexWrap:'wrap', fontSize:12.5, color:'#3B4A6B' }}>
        {p.rating != null && <span style={{ display:'flex', alignItems:'center', gap:4 }}><Star size={13} color="#F59E0B" fill="#F59E0B" />{p.rating.toFixed(1)} ({p.reviews})</span>}
        {p.open_now != null && <span style={{ display:'flex', alignItems:'center', gap:4, color: p.open_now ? '#16A34A' : '#DC2626', fontWeight:600 }}><Clock size={13} />{p.open_now ? 'Open now' : 'Closed now'}</span>}
      </div>
      <div style={{ display:'flex', gap:8, marginTop:'auto', paddingTop:4, flexWrap:'wrap' }}>
        {p.phone
          ? <a href={`tel:${p.phone.replace(/\s/g, '')}`} style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10, background: accent, color:'#fff', fontSize:13, fontWeight:700, textDecoration:'none' }}><Phone size={14} />{p.phone}</a>
          : <span style={{ fontSize:12.5, color:'#94A3B8', padding:'8px 0' }}>No phone listed</span>}
        {p.maps_url && <a href={p.maps_url} target="_blank" rel="noreferrer" style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'8px 14px', borderRadius:10, border:'1px solid #E2E8F0', color:'#0F1F4B', fontSize:13, fontWeight:700, textDecoration:'none' }}><Navigation size={14} />Directions</a>}
        {p.website && <a href={p.website} target="_blank" rel="noreferrer" style={{ display:'inline-flex', alignItems:'center', gap:6, padding:'8px 12px', borderRadius:10, border:'1px solid #E2E8F0', color:'#0F1F4B', fontSize:13, fontWeight:600, textDecoration:'none' }}><Globe size={14} />Website</a>}
      </div>
    </div>
  );
}

export default function AreaFinder({ onBook, onViewProfile }: { onBook: (id: string) => void; onViewProfile?: (id: string) => void }) {
  const [country, setCountry] = useState('IN');
  const [state, setState] = useState('');
  const [cityName, setCityName] = useState('');
  const [areaQ, setAreaQ] = useState('');
  const [areaOpen, setAreaOpen] = useState(false);
  const [area, setArea] = useState<Area | null>(null);
  const [areaErr, setAreaErr] = useState('');
  const [tab, setTab] = useState<'doctors' | 'hospitals' | 'trauma' | 'ambulance'>('hospitals');
  const [chemistId, setChemistId] = useState('');
  const session = useRef(newSession());
  const [debouncedQ, setDebouncedQ] = useState('');

  useEffect(() => { const t = setTimeout(() => setDebouncedQ(areaQ.trim()), 300); return () => clearTimeout(t); }, [areaQ]);

  const { data: countries } = useQuery({ queryKey: ['geo-countries'], staleTime: Infinity, queryFn: async () => (await api.get('/places/countries')).data.data as any[] });
  const { data: states } = useQuery({ queryKey: ['geo-states', country], enabled: !!country, staleTime: Infinity, queryFn: async () => (await api.get('/places/states', { params: { country } })).data.data as any[] });
  const { data: cities } = useQuery({ queryKey: ['geo-cities', country, state], enabled: !!country && !!state, staleTime: Infinity, queryFn: async () => (await api.get('/places/cities', { params: { country, state } })).data.data as any[] });
  const city = useMemo(() => cities?.find(c => c.name === cityName), [cities, cityName]);

  const { data: suggestions, isFetching: suggesting, error: suggestErr } = useQuery({
    queryKey: ['geo-areas', country, cityName, debouncedQ],
    retry: false,
    enabled: !!city && debouncedQ.length >= 2 && areaOpen,
    queryFn: async () => {
      const input = `${debouncedQ}${cityName && !debouncedQ.toLowerCase().includes(cityName.toLowerCase()) ? `, ${cityName}` : ''}`;
      const body: any = { input, includedPrimaryTypes: ['(regions)'], includedRegionCodes: [country.toLowerCase()], sessionToken: session.current,
        locationBias: { circle: { center: { latitude: city.lat, longitude: city.lng }, radius: 30000 } } };
      const data = await google('/places:autocomplete', body, 'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text');
      return (data.suggestions || []).map((x: any) => x.placePrediction).filter(Boolean).map((p: any) => ({ place_id: p.placeId, text: p.text?.text }));
    },
  });

  const { data: nearby, isLoading: loadingNearby, error: nearbyErr } = useQuery({
    queryKey: ['geo-nearby', area?.place_id],
    enabled: !!area,
    staleTime: 10 * 60 * 1000,
    retry: false,
    queryFn: () => loadNearby(area!.lat, area!.lng, cityName, country),
  });

  const reset = (level: 'country' | 'state' | 'city') => {
    if (level === 'country') { setState(''); setCityName(''); }
    if (level !== 'city') setCityName('');
    setArea(null); setAreaQ(''); setChemistId(''); setAreaErr('');
  };

  const pickArea = async (s: { place_id: string; text: string }) => {
    setAreaOpen(false); setAreaQ(s.text); setAreaErr('');
    try {
      const p = await google(`/places/${encodeURIComponent(s.place_id)}?sessionToken=${encodeURIComponent(session.current)}`, null, 'id,displayName,formattedAddress,location,addressComponents', 'GET');
      const postal = (p.addressComponents || []).find((c: any) => (c.types || []).includes('postal_code'))?.longText || null;
      setArea({ place_id: p.id, name: p.displayName?.text, address: p.formattedAddress, postal_code: postal, lat: p.location?.latitude, lng: p.location?.longitude });
      setChemistId(''); setTab('hospitals');
    } catch (e: any) {
      setAreaErr(e?.message || 'Could not load this area.');
    } finally { session.current = newSession(); }
  };

  const errMsg = (nearbyErr as any)?.message;
  const chemist: Place | undefined = nearby?.chemists?.find((c: Place) => c.id === chemistId);

  const TABS = [
    { id:'hospitals', label:'Hospitals',       Icon: Building2,   list: nearby?.hospitals, accent:'#2563EB' },
    { id:'trauma',    label:'Trauma centres',  Icon: Siren,       list: nearby?.trauma_centres, accent:'#DC2626' },
    { id:'ambulance', label:'Ambulances',      Icon: Ambulance,   list: nearby?.ambulances, accent:'#EA580C' },
    { id:'doctors',   label:'Deemona doctors', Icon: Stethoscope, list: nearby?.doctors, accent:'#0A7B6C' },
  ] as const;
  const active = TABS.find(t => t.id === tab)!;

  return (
    <div>
      <style>{CSS}</style>

      {/* Selectors */}
      <div className="af-sel" style={{ marginBottom:14 }}>
        <div>
          <label style={lbl}>Country</label>
          <select style={sel} value={country} onChange={e => { setCountry(e.target.value); reset('country'); }}>
            {(countries || [{ code:'IN', name:'India', flag:'🇮🇳' }]).map((c: any) => <option key={c.code} value={c.code}>{c.flag} {c.name}</option>)}
          </select>
        </div>
        <div>
          <label style={lbl}>State</label>
          <select style={sel} value={state} onChange={e => { setState(e.target.value); reset('state'); }} disabled={!states}>
            <option value="">Select state</option>
            {(states || []).map((s: any) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
        </div>
        <div>
          <label style={lbl}>City</label>
          <select style={sel} value={cityName} onChange={e => { setCityName(e.target.value); reset('city'); }} disabled={!state || !cities}>
            <option value="">{state && !cities ? 'Loading…' : 'Select city'}</option>
            {(cities || []).map((c: any) => <option key={`${c.name}${c.lat}`} value={c.name}>{c.name}</option>)}
          </select>
        </div>
        <div style={{ position:'relative' }}>
          <label style={lbl}>Area / PIN code</label>
          <div style={{ position:'relative' }}>
            <Search size={16} color="#94A3B8" style={{ position:'absolute', left:12, top:'50%', transform:'translateY(-50%)' }} />
            <input
              style={{ ...sel, paddingLeft:36, paddingRight:32 }}
              placeholder={city ? 'Type area or PIN code' : 'Select a city first'}
              disabled={!city}
              value={areaQ}
              onChange={e => { setAreaQ(e.target.value); setAreaOpen(true); }}
              onFocus={() => setAreaOpen(true)}
              onBlur={() => setTimeout(() => setAreaOpen(false), 200)}
            />
            {areaQ && <button onClick={() => { setAreaQ(''); setArea(null); }} style={{ position:'absolute', right:8, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', padding:4 }}><X size={15} color="#94A3B8" /></button>}
          </div>
          {areaOpen && city && debouncedQ.length >= 2 && (
            <div style={{ position:'absolute', zIndex:30, top:'100%', left:0, right:0, marginTop:6, background:'#fff', border:'1px solid #E2E8F0', borderRadius:12, boxShadow:'0 12px 30px rgba(30,64,120,.15)', maxHeight:280, overflowY:'auto' }}>
              {suggestErr ? <div style={{ padding:14, fontSize:13, color:'#DC2626' }}>{(suggestErr as any)?.message || 'Area search is unavailable right now.'}</div>
                : suggesting && !suggestions ? <div style={{ padding:14, fontSize:13, color:'#64748B' }}>Searching…</div>
                : !suggestions?.length ? <div style={{ padding:14, fontSize:13, color:'#64748B' }}>No matching areas</div>
                : suggestions.map((s: any) => (
                  <div key={s.place_id} onMouseDown={() => pickArea(s)} style={{ padding:'11px 14px', fontSize:14, color:'#0F1F4B', cursor:'pointer', borderBottom:'1px solid #F1F5F9', display:'flex', gap:8 }}>
                    <MapPin size={15} color="#0891B2" style={{ flexShrink:0, marginTop:2 }} />{s.text}
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
      {areaErr && <div style={{ color:'#DC2626', fontSize:13.5, marginBottom:10 }}>{areaErr}</div>}

      {!area && (
        <div style={{ padding:'26px 20px', borderRadius:16, background:'#F8FAFC', border:'1px dashed #CBD5E1', textAlign:'center', fontSize:14.5, color:'#64748B' }}>
          Choose your country, state, city and area to see doctors, hospitals, trauma centres, ambulances and chemists near you.
        </div>
      )}

      {area && (
        <>
          {/* Selected area */}
          <div style={{ display:'flex', alignItems:'center', gap:10, flexWrap:'wrap', margin:'6px 0 18px' }}>
            <MapPin size={18} color="#F97316" />
            <span style={{ fontSize:16, fontWeight:800, color:'#0F1F4B' }}>{area.name}</span>
            {area.postal_code && <span style={{ padding:'3px 10px', borderRadius:999, background:'#FFF7ED', color:'#C2410C', fontSize:13, fontWeight:700 }}>PIN {area.postal_code}</span>}
            <span style={{ fontSize:13, color:'#64748B' }}>{area.address}</span>
          </div>

          {loadingNearby && <div style={{ display:'flex', alignItems:'center', gap:8, padding:24, color:'#64748B', fontSize:14 }}><Loader2 size={18} className="spin" style={{ animation:'spin 1s linear infinite' }} />Finding healthcare near {area.name}…<style>{'@keyframes spin{to{transform:rotate(360deg)}}'}</style></div>}
          {errMsg && <div style={{ padding:16, borderRadius:12, background:'#FEF2F2', color:'#991B1B', fontSize:14 }}>{errMsg}</div>}

          {nearby && (
            <>
              {/* Emergency numbers */}
              <div style={{ background:'linear-gradient(135deg,#FEF2F2,#FFF7ED)', border:'1px solid #FECACA', borderRadius:18, padding:18, marginBottom:20 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:16, fontWeight:800, color:'#991B1B', marginBottom:12 }}><Siren size={19} />Emergency numbers</div>
                <div className="af-em">
                  {nearby.emergency_numbers.map((n: any) => (
                    <a key={n.number + n.label} href={`tel:${n.number}`} style={{ display:'flex', alignItems:'center', gap:10, padding:'10px 12px', borderRadius:12, background:'#fff', border:'1px solid #FECACA', textDecoration:'none' }}>
                      <span style={{ fontSize:19, fontWeight:800, color:'#DC2626', minWidth:46 }}>{n.number}</span>
                      <span style={{ fontSize:12.5, color:'#7F1D1D', fontWeight:600, lineHeight:1.25 }}>{n.label}</span>
                    </a>
                  ))}
                </div>
              </div>

              {/* Chemist dropdown */}
              <div style={{ background:'#F0FDF4', border:'1px solid #BBF7D0', borderRadius:18, padding:18, marginBottom:20 }}>
                <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:16, fontWeight:800, color:'#166534', marginBottom:10 }}><Pill size={19} />Chemists near {area.name}</div>
                {nearby.chemists === null ? <div style={{ fontSize:13.5, color:'#64748B' }}>Couldn't load chemists right now.</div>
                  : !nearby.chemists.length ? <div style={{ fontSize:13.5, color:'#64748B' }}>No chemist shops found within 3 km.</div>
                  : <>
                    <select style={{ ...sel, borderColor:'#BBF7D0', marginBottom: chemist ? 12 : 0 }} value={chemistId} onChange={e => setChemistId(e.target.value)}>
                      <option value="">Select a chemist shop ({nearby.chemists.length} found)</option>
                      {nearby.chemists.map((c: Place) => <option key={c.id} value={c.id}>{c.name}{c.distance_km != null ? ` — ${c.distance_km} km` : ''}{c.open_now ? ' · open now' : ''}</option>)}
                    </select>
                    {chemist && <PlaceCard p={chemist} accent="#16A34A" />}
                  </>}
              </div>

              {/* Tabs */}
              <div style={{ display:'flex', gap:8, overflowX:'auto', paddingBottom:4, marginBottom:16 }}>
                {TABS.map(t => (
                  <button key={t.id} className={`af-tab${tab === t.id ? ' on' : ''}`} onClick={() => setTab(t.id)}>
                    <t.Icon size={16} />{t.label}{Array.isArray(t.list) ? ` (${t.list.length})` : ''}
                  </button>
                ))}
              </div>

              {tab === 'doctors' ? (
                !nearby.doctors.length
                  ? <div style={{ padding:20, borderRadius:14, background:'#F8FAFC', color:'#64748B', fontSize:14 }}>No Deemona doctors are listed in {cityName} yet. You can still consult any doctor online from the list above.</div>
                  : <div className="af-grid">
                    {nearby.doctors.map((d: any) => (
                      <div key={d.id} style={{ background:'#fff', border:'1px solid #E6ECF5', borderRadius:16, padding:16, display:'flex', flexDirection:'column', gap:6 }}>
                        <div style={{ fontSize:15.5, fontWeight:800, color:'#0F1F4B' }}>{d.full_name}</div>
                        <div style={{ fontSize:13, color:'#64748B', textTransform:'capitalize' }}>{[d.degree, d.specialization].filter(Boolean).join(' · ')}{d.medical_system ? ` · ${d.medical_system}` : ''}</div>
                        <div style={{ fontSize:12.5, color:'#3B4A6B' }}>{d.city}{d.experience_years ? ` · ${d.experience_years} yrs` : ''}{d.avg_rating ? ` · ⭐ ${parseFloat(d.avg_rating).toFixed(1)}` : ''}</div>
                        <div style={{ display:'flex', gap:8, marginTop:8 }}>
                          {onViewProfile && <button onClick={() => onViewProfile(d.id)} style={{ padding:'8px 14px', borderRadius:10, border:'1px solid #E2E8F0', background:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>Profile</button>}
                          <button onClick={() => onBook(d.id)} style={{ padding:'8px 16px', borderRadius:10, border:'none', background:'#F97316', color:'#fff', fontSize:13, fontWeight:700, cursor:'pointer' }}>Book</button>
                        </div>
                      </div>
                    ))}
                  </div>
              ) : active.list === null ? (
                <div style={{ padding:20, borderRadius:14, background:'#F8FAFC', color:'#64748B', fontSize:14 }}>Couldn't load {active.label.toLowerCase()} right now. Please try again.</div>
              ) : !active.list?.length ? (
                <div style={{ padding:20, borderRadius:14, background:'#F8FAFC', color:'#64748B', fontSize:14 }}>No {active.label.toLowerCase()} found near {area.name}.</div>
              ) : (
                <div className="af-grid">{(active.list as Place[]).map(p => <PlaceCard key={p.id} p={p} accent={active.accent} />)}</div>
              )}

              <div style={{ marginTop:14, fontSize:12, color:'#94A3B8' }}>
                Hospital, trauma centre, ambulance and chemist listings: Google Maps. Details can change, so call ahead. In an emergency, dial 112.
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
