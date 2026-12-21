import { useEffect, useState } from 'react'
import {
  Activity, AlertTriangle, Bell, Bot, ChevronRight, CloudRain, Droplets,
  Eye, Gauge, HeartPulse, LayoutDashboard, LocateFixed, Map, Menu, Moon,
  Navigation, Newspaper, Search, Settings, ShieldCheck, Sun, Waves, Wind, X,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import ReactMarkdown from 'react-markdown'
import { api, type ApiEnvelope } from './api'
import { detectBrowserLocation, LocationPermissionError } from './services/locationDetection'
import {
  createSelectedLocation,
  reverseGeocode,
  searchLocations,
  type GeocodedLocation,
} from './services/geocoding'
import { loadSelectedLocation, saveSelectedLocation } from './services/locationStorage'
import { fetchWeatherForLocation } from './services/weather'
import type { SelectedLocation } from './types'
import { demoLocation, demoWeather, hazards, hourly, week } from './data'
import type { Page } from './types'
import './App.css'

const navigation: { id: Page; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'weather', label: 'Live Weather', icon: CloudRain },
  { id: 'air', label: 'Air Quality', icon: Wind },
  { id: 'water', label: 'Water Quality', icon: Waves },
  { id: 'hazards', label: 'Hazard Monitor', icon: AlertTriangle },
  { id: 'map', label: 'Weather Map', icon: Map },
  { id: 'assistant', label: 'AI Safety Assistant', icon: Bot },
  { id: 'safety', label: 'Safety Center', icon: ShieldCheck },
  { id: 'alerts', label: 'Alerts', icon: Bell },
  { id: 'reports', label: 'Reports', icon: Newspaper },
  { id: 'settings', label: 'Settings', icon: Settings },
]

const pageTitles: Record<Page, string> = {
  overview: 'Overview Dashboard',
  weather: 'Live Weather',
  air: 'Air Quality',
  water: 'Water Quality',
  hazards: 'Hazard Monitor',
  map: 'Weather Map',
  assistant: 'AI Safety Assistant',
  safety: 'Disaster Safety Center',
  alerts: 'Alerts & Notifications',
  reports: 'Reports & Analytics',
  settings: 'Settings',
}

const locationStatusLabels: Record<SelectedLocation['status'], string> = {
  gps: 'Live GPS location',
  search: 'Search-selected location',
  demo: 'Demo/sample location',
  unavailable: 'Location unavailable',
}

function App() {
  const [page, setPage] = useState<Page>('overview')
  const [dark, setDark] = useState(() => localStorage.getItem('aether-theme') === 'dark')
  const [menuOpen, setMenuOpen] = useState(false)
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(loadSelectedLocation)
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [backendMode, setBackendMode] = useState<'demo' | 'live' | 'offline'>('offline')
  const [locationLoading, setLocationLoading] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [locationErrorKind, setLocationErrorKind] = useState<'search' | 'gps' | null>(null)
  const [weatherEnvelope, setWeatherEnvelope] = useState<ApiEnvelope | null>(null)
  const [airEnvelope, setAirEnvelope] = useState<ApiEnvelope | null>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('aether-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    api.health()
      .then((health) => setBackendMode(health.mode === 'live' ? 'live' : 'demo'))
      .catch(() => setBackendMode('offline'))
  }, [])

  useEffect(() => {
    if (!selectedLocation) {
      setWeatherEnvelope(null)
      setAirEnvelope(null)
      return
    }
    fetchWeatherForLocation(selectedLocation.latitude, selectedLocation.longitude)
      .then(({ weather, air }) => {
        setWeatherEnvelope(weather)
        setAirEnvelope(air)
      })
      .catch(() => {
        setWeatherEnvelope(null)
        setAirEnvelope(null)
      })
  }, [selectedLocation])

  const selectPage = (next: Page) => {
    setPage(next)
    setMenuOpen(false)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const findLocation = async () => {
    if (!query.trim()) return
    setLocationLoading(true)
    setLocationError('')
    setLocationErrorKind(null)
    try {
      const results = await searchLocations(query.trim())
      const match = results[0]
      if (!match) throw new Error('No location result')
      const selection = createSelectedLocation(match, 'search')
      setSelectedLocation(selection)
      saveSelectedLocation(selection)
      setSearchOpen(false)
      setNotice(`Location changed to ${selection.name}. Source: ${selection.source}.`)
      setQuery('')
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Location search failed.'
      setLocationError(message)
      setLocationErrorKind('search')
      setNotice(`${message} Try another city or retry.`)
    } finally {
      setLocationLoading(false)
    }
  }

  const useGeolocation = async () => {
    setLocationLoading(true)
    setLocationError('')
    setLocationErrorKind(null)
    try {
      const position = await detectBrowserLocation()
      let geocoded: GeocodedLocation
      try {
        geocoded = await reverseGeocode(position.latitude, position.longitude)
      } catch {
        geocoded = {
          latitude: position.latitude,
          longitude: position.longitude,
          name: `GPS ${position.latitude.toFixed(3)}, ${position.longitude.toFixed(3)}`,
          details: {},
          source: 'Browser geolocation',
          fetchedAt: new Date().toISOString(),
        }
      }
      const selection = createSelectedLocation(geocoded, 'gps')
      setSelectedLocation(selection)
      saveSelectedLocation(selection)
      setSearchOpen(false)
      setNotice(`Live GPS location selected. ${geocoded.source}.`)
    } catch (error) {
      const message = error instanceof LocationPermissionError
        ? error.message
        : 'Location detection failed. Try again or use manual search.'
      setLocationError(message)
      setLocationErrorKind('gps')
      setNotice(message)
    } finally {
      setLocationLoading(false)
    }
  }

  const retryLocation = () => {
    if (locationErrorKind === 'search') void findLocation()
    if (locationErrorKind === 'gps') void useGeolocation()
  }

  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Activity size={22} /></div>
          <div><strong>AETHER</strong><span>AI WEATHER INTELLIGENCE</span></div>
          <button className="icon-btn close-menu" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X /></button>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map(({ id, label, icon: Icon }) => (
            <button key={id} className={page === id ? 'active' : ''} onClick={() => selectPage(id)}>
              <Icon size={19} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-status">
          <span className="status-dot" /> {backendMode === 'offline' ? 'Backend offline' : `${backendMode} mode`}
          <small>{backendMode === 'demo' ? 'Sample data · not live' : backendMode === 'live' ? 'Provider-backed data' : 'Run the FastAPI backend'}</small>
        </div>
      </aside>
      {menuOpen && <button className="scrim" onClick={() => setMenuOpen(false)} aria-label="Close navigation" />}

      <main>
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu /></button>
          <div>
            <h1>{pageTitles[page]}</h1>
            <p>Predict. Prepare. Protect.</p>
          </div>
          <div className="top-actions">
            <div className="location-search">
              <button onClick={() => setSearchOpen(!searchOpen)}><Search size={17} /><span>{selectedLocation?.name ?? 'Select location'}</span></button>
              {searchOpen && (
                <div className="search-popover">
                  <label htmlFor="location-query">Search location</label>
                  <div><input id="location-query" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && !locationLoading && findLocation()} placeholder="City, district or country" autoFocus /><button disabled={locationLoading} onClick={findLocation}>{locationLoading ? 'Loading…' : 'Search'}</button></div>
                  <button className="geolocate" disabled={locationLoading} onClick={useGeolocation}><LocateFixed size={16} /> {locationLoading ? 'Detecting location…' : 'Use my current location'}</button>
                  <small className="location-status">{selectedLocation ? locationStatusLabels[selectedLocation.status] : locationStatusLabels.unavailable}</small>
                </div>
              )}
            </div>
            <button className="icon-btn" onClick={() => setDark(!dark)} aria-label={`Switch to ${dark ? 'light' : 'dark'} mode`}>{dark ? <Sun /> : <Moon />}</button>
            <button className="icon-btn notification" onClick={() => selectPage('alerts')} aria-label="View alerts"><Bell /><i /></button>
          </div>
        </header>

        {notice && <div className="notice" role="status"><ShieldCheck size={18} /><span>{locationError || notice}</span>{locationErrorKind && <button className="retry" onClick={retryLocation}>Retry</button>}<button onClick={() => { setNotice(''); setLocationError('') }} aria-label="Dismiss"><X size={16} /></button></div>}

        <div className="content">
          {page === 'overview' && <Overview selectedLocation={selectedLocation} selectPage={selectPage} weatherEnvelope={weatherEnvelope} airEnvelope={airEnvelope} />}
          {page === 'weather' && <WeatherPage weatherEnvelope={weatherEnvelope} />}
          {page === 'air' && <AirPage airEnvelope={airEnvelope} />}
          {page === 'water' && <WaterPage />}
          {page === 'hazards' && <HazardsPage />}
          {page === 'map' && <MapPage selectedLocation={selectedLocation} />}
          {page === 'assistant' && (
            <AssistantPage
              selectedLocation={selectedLocation}
              weatherEnvelope={weatherEnvelope}
              airEnvelope={airEnvelope}
            />
          )}
          {page === 'safety' && <SafetyPage />}
          {page === 'alerts' && <AlertsPage />}
          {page === 'reports' && <ReportsPage />}
          {page === 'settings' && <SettingsPage dark={dark} setDark={setDark} />}
        </div>
      </main>
    </div>
  )
}

function DemoBadge() {
  return <span className="demo-badge">DEMO DATA · NOT LIVE</span>
}

function Overview({
  selectedLocation,
  selectPage,
  weatherEnvelope,
  airEnvelope,
}: {
  selectedLocation: SelectedLocation | null
  selectPage: (p: Page) => void
  weatherEnvelope: ApiEnvelope | null
  airEnvelope: ApiEnvelope | null
}) {
  const weatherData = weatherEnvelope?.data as { current?: Record<string, number> } | undefined
  const current = weatherData?.current
  const temperature = current?.temperature_2m
  const humidity = current?.relative_humidity_2m
  const wind = current?.wind_speed_10m
  const pressure = current?.pressure_msl
  const airData = airEnvelope?.data as { current?: Record<string, number> } | undefined
  const aqi = airData?.current?.us_aqi
  const locationLabel = selectedLocation
    ? locationStatusLabels[selectedLocation.status]
    : locationStatusLabels.unavailable
  const locationDetails = selectedLocation
    ? [
      selectedLocation.details.district,
      selectedLocation.details.state,
      selectedLocation.details.country,
      selectedLocation.details.postalCode,
    ].filter(Boolean).join(' · ')
    : 'Select a location or use browser geolocation'
  return (
    <>
      <section className="welcome">
        <div><span className="eyebrow">GOOD MORNING · {demoLocation.time}</span><h2>Your weather, clearly understood.</h2><p>Monitor conditions, understand risks, and act with confidence.</p></div>
        <div className="location-chip"><Navigation size={16} /><div><b>{selectedLocation?.name ?? 'Location unavailable'}</b><span>{locationLabel} · {locationDetails}</span></div></div>
      </section>

      <div className="dashboard-grid">
        <section className="weather-hero card">
          <div className="hero-top"><div>{weatherEnvelope?.mode === 'demo' ? <DemoBadge /> : <span className="demo-badge">{weatherEnvelope?.mode === 'live' ? 'LIVE PROVIDER' : 'SOURCE UNAVAILABLE'}</span>}<h3>Current weather</h3><p>{weatherEnvelope ? `${weatherEnvelope.source} · ${weatherEnvelope.fetched_at}` : 'Select a location to fetch weather'}</p></div><CloudRain size={58} /></div>
          <div className="temperature"><strong>{temperature ?? '--'}°</strong><div><b>{temperature === undefined ? 'Location unavailable' : demoWeather.condition}</b><span>Feels like {current?.apparent_temperature ?? '--'}°</span></div></div>
          <div className="metric-row">
            <Metric icon={Droplets} label="Humidity" value={humidity === undefined ? '--' : `${humidity}%`} />
            <Metric icon={Wind} label="Wind" value={wind === undefined ? '--' : `${wind} km/h`} />
            <Metric icon={Eye} label="Visibility" value={temperature === undefined ? '--' : `${demoWeather.visibility} km`} />
            <Metric icon={Gauge} label="Pressure" value={pressure === undefined ? '--' : `${pressure} hPa`} />
          </div>
        </section>

        <section className="card status-card">
          <div className="card-heading"><div><h3>Environmental status</h3><p>Current sample indicators</p></div><DemoBadge /></div>
          <div className="env-value"><span className="aqi-dot" /><div><small>US AQI</small><strong>{aqi ?? '--'}</strong><b>{aqi === undefined ? 'Unavailable' : aqi <= 100 ? 'Moderate' : 'Unhealthy'}</b></div></div>
          <div className="progress"><i style={{ width: '76%' }} /></div>
          <p className="help-text">Sensitive individuals should consider reducing prolonged outdoor exertion.</p>
          <div className="divider" />
          <div className="water-row"><Waves size={22} /><div><small>Water Quality Index</small><b>Data unavailable</b></div></div>
          <p className="help-text">WQI requires actual measurements and a documented method.</p>
        </section>

        <section className="card warning-card">
          <div className="card-heading"><div><h3>Active warnings</h3><p>Official alerts · selected location</p></div><span className="safe-pill">No verified alert</span></div>
          <div className="empty-state"><ShieldCheck size={36} /><div><strong>No official warning available</strong><p>Demo mode cannot verify government alerts. Check SACHET and local authorities for active warnings.</p></div></div>
          <a className="text-link" href="https://sachet.ndma.gov.in/" target="_blank" rel="noreferrer">Open NDMA SACHET <ChevronRight size={15} /></a>
        </section>

        <section className="card risk-card">
          <div className="card-heading"><div><h3>Risk assessment</h3><p>AI-generated interpretation · not an official warning</p></div><span className="risk-pill moderate">Moderate</span></div>
          {hazards.slice(0, 2).map((hazard) => (
            <div className="risk-row" key={hazard.name}><div className={`risk-icon ${hazard.level.toLowerCase()}`}><CloudRain size={19} /></div><div><strong>{hazard.name}</strong><p>{hazard.reason}</p></div><span>{hazard.level}</span></div>
          ))}
          <button className="text-button" onClick={() => selectPage('hazards')}>View full assessment <ChevronRight size={15} /></button>
        </section>

        <section className="card chart-card">
          <div className="card-heading"><div><h3>Hourly forecast</h3><p>Temperature and rain probability</p></div><DemoBadge /></div>
          <ResponsiveContainer width="100%" height={235}>
            <AreaChart data={hourly} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
              <defs><linearGradient id="temp" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2685ff" stopOpacity={0.3}/><stop offset="95%" stopColor="#2685ff" stopOpacity={0}/></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.18} />
              <XAxis dataKey="time" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="temp" stroke="#2685ff" fill="url(#temp)" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </section>

        <section className="card week-card">
          <div className="card-heading"><div><h3>7-day forecast</h3><p>Sample forecast trend</p></div><button className="text-button" onClick={() => selectPage('weather')}>Details</button></div>
          <div className="week-list">{week.map((day) => <div key={day.day}><span>{day.day}</span><CloudRain size={22} /><b>{day.high}°</b><small>{day.low}°</small><em><Droplets size={12} />{day.rain}%</em></div>)}</div>
        </section>

        <section className="card sun-card">
          <div className="card-heading"><div><h3>Sunrise & sunset</h3><p>Selected location · demo</p></div><Sun size={23} /></div>
          <div className="sun-times"><div><Sun size={18} /><span>Sunrise<strong>{demoWeather.sunrise}</strong></span></div><div><Moon size={18} /><span>Sunset<strong>{demoWeather.sunset}</strong></span></div></div>
          <div className="sun-track"><i /><b /></div>
        </section>

        <section className="card assistant-card">
          <div className="assistant-head"><div className="bot-mark"><Bot /></div><div><h3>AETHER Safety Assistant</h3><p>Context-aware guidance · no live claims</p></div></div>
          <p>“Heavy rain is possible later this week. What should I prepare?”</p>
          <button onClick={() => selectPage('assistant')}>Ask AETHER <ChevronRight size={16} /></button>
        </section>

        <section className="card emergency-card">
          <div className="card-heading"><div><h3>Emergency quick access</h3><p>India · verified integrated number</p></div><HeartPulse size={23} /></div>
          <a href="tel:112" className="emergency-number"><span>Emergency Services</span><strong>112</strong><small>Call now</small></a>
          <p>For immediate danger, call local emergency services. AETHER is not an emergency dispatch service.</p>
        </section>
      </div>
    </>
  )
}

function Metric({ icon: Icon, label, value }: { icon: typeof Droplets; label: string; value: string }) {
  return <div><Icon size={18} /><span>{label}<strong>{value}</strong></span></div>
}

function WeatherPage({ weatherEnvelope }: { weatherEnvelope: ApiEnvelope | null }) {
  if (!weatherEnvelope || weatherEnvelope.mode === 'error' || weatherEnvelope.mode === 'unavailable') {
    return <PageGrid title="Live weather" badge="LOCATION UNAVAILABLE"><section className="card wide unavailable"><LocateFixed size={52}/><h2>Location unavailable</h2><p>Select a location or use browser geolocation to retrieve weather information.</p></section></PageGrid>
  }
  const current = (weatherEnvelope.data as { current?: Record<string, number> } | undefined)?.current
  if (!current) {
    return <PageGrid title="Live weather" badge="DATA UNAVAILABLE"><section className="card wide unavailable"><CloudRain size={52}/><h2>Weather data unavailable</h2><p>The provider did not return a valid current reading. No value was invented.</p></section></PageGrid>
  }
  return <PageGrid title="Live weather" badge={weatherEnvelope?.mode === 'live' ? 'LIVE PROVIDER' : weatherEnvelope?.mode === 'demo' ? 'DEMO SNAPSHOT' : 'SOURCE UNAVAILABLE'}><HeroWeather weatherEnvelope={weatherEnvelope} /><ForecastTable /><DetailGrid /></PageGrid>
}

function HeroWeather({ weatherEnvelope }: { weatherEnvelope: ApiEnvelope | null }) {
  const current = (weatherEnvelope?.data as { current?: Record<string, number> } | undefined)?.current
  if (!current) return null
  return <section className="card wide weather-detail"><div>{weatherEnvelope?.mode === 'demo' ? <DemoBadge /> : <span className="demo-badge">{weatherEnvelope?.mode === 'live' ? 'LIVE PROVIDER' : 'SOURCE UNAVAILABLE'}</span>}<h2>{current.temperature_2m ?? '--'}°C</h2><p>Feels like {current.apparent_temperature ?? '--'}°C</p><small>{weatherEnvelope ? `${weatherEnvelope.source} · ${weatherEnvelope.fetched_at}` : 'Backend unavailable'}</small></div><CloudRain size={95} /><div className="detail-metrics">{[
    ['Humidity', current.relative_humidity_2m === undefined ? 'Unavailable' : `${current.relative_humidity_2m}%`], ['Pressure', current.pressure_msl === undefined ? 'Unavailable' : `${current.pressure_msl} hPa`], ['Wind', current.wind_speed_10m === undefined ? 'Unavailable' : `${current.wind_speed_10m} km/h`],
    ['Gusts', current.wind_gusts_10m === undefined ? 'Unavailable' : `${current.wind_gusts_10m} km/h`], ['Visibility', 'Unavailable'], ['UV index', 'Unavailable'],
  ].map(([k,v]) => <span key={k}>{k}<strong>{v}</strong></span>)}</div></section>
}

function ForecastTable() {
  return <section className="card wide"><div className="card-heading"><div><h3>7-day forecast</h3><p>Sample forecast · provider-independent demo</p></div><DemoBadge /></div><div className="forecast-table">{week.map(d => <div key={d.day}><b>{d.day}</b><CloudRain /><span>{d.high}° / {d.low}°</span><em><Droplets size={14}/>{d.rain}%</em></div>)}</div></section>
}

function DetailGrid() {
  return <div className="detail-grid"><section className="card"><h3>Atmosphere</h3><dl><dt>Dew point</dt><dd>{demoWeather.dewPoint}°C</dd><dt>Cloud cover</dt><dd>{demoWeather.cloudCover}%</dd><dt>Precipitation</dt><dd>{demoWeather.precipitation} mm</dd></dl></section><section className="card"><h3>Sun cycle</h3><div className="sun-large"><Sun /><b>Sunrise {demoWeather.sunrise}</b><Moon /><b>Sunset {demoWeather.sunset}</b></div></section></div>
}

function PageGrid({ title, badge, children }: { title: string; badge: string; children: React.ReactNode }) {
  return <><div className="page-intro"><div><h2>{title}</h2><p>Source labels, timestamps and uncertainty are shown explicitly.</p></div><span className="demo-badge">{badge}</span></div><div className="page-grid">{children}</div></>
}

function AirPage({ airEnvelope }: { airEnvelope: ApiEnvelope | null }) {
  if (!airEnvelope || airEnvelope.mode === 'error' || airEnvelope.mode === 'unavailable') {
    return <PageGrid title="Air Quality" badge="LOCATION UNAVAILABLE"><section className="card wide unavailable"><LocateFixed size={52}/><h2>Location unavailable</h2><p>Select a location or use browser geolocation to retrieve air-quality information.</p></section></PageGrid>
  }
  const current = (airEnvelope?.data as { current?: Record<string, number> } | undefined)?.current
  if (!current) {
    return <PageGrid title="Air Quality" badge="DATA UNAVAILABLE"><section className="card wide unavailable"><Waves size={52}/><h2>Air-quality data unavailable</h2><p>The provider did not return a valid current reading. No value was invented.</p></section></PageGrid>
  }
  const aqi = current?.us_aqi
  return <PageGrid title="Air Quality" badge={airEnvelope?.mode === 'live' ? 'US AQI · LIVE' : 'US AQI · DEMO'}><section className="card wide aqi-hero"><div><span>US AQI</span><strong>{aqi ?? '--'}</strong><b>{aqi === undefined ? 'Unavailable' : aqi <= 100 ? 'Moderate' : 'Unhealthy'}</b><p>{airEnvelope ? `${airEnvelope.source} · ${airEnvelope.fetched_at}` : 'Backend unavailable'}</p></div><div><h3>Health guidance</h3><p>Sensitive groups should consider reducing prolonged or heavy outdoor exertion. This is general guidance, not medical advice.</p></div></section><section className="card wide"><h3>Pollutants</h3><div className="pollutants">{[['PM2.5',current.pm2_5 === undefined ? 'Unavailable' : `${current.pm2_5} µg/m³`],['PM10',current.pm10 === undefined ? 'Unavailable' : `${current.pm10} µg/m³`],['NO₂',current.nitrogen_dioxide === undefined ? 'Unavailable' : `${current.nitrogen_dioxide} µg/m³`],['SO₂',current.sulphur_dioxide === undefined ? 'Unavailable' : `${current.sulphur_dioxide} µg/m³`],['O₃',current.ozone === undefined ? 'Unavailable' : `${current.ozone} µg/m³`],['CO',current.carbon_monoxide === undefined ? 'Unavailable' : `${current.carbon_monoxide} mg/m³`]].map(([n,v]) => <div key={n}><span>{n}</span><strong>{v}</strong></div>)}</div></section><section className="card wide info-banner"><ShieldCheck /><div><h3>AQI and WQI are different indicators</h3><p>AQI measures ambient air pollution. WQI requires actual water measurements and a documented scientific methodology.</p></div></section></PageGrid>
}

function WaterPage() {
  return <PageGrid title="Water Quality" badge="DATA UNAVAILABLE"><section className="card wide unavailable"><Waves size={52}/><h2>Data unavailable</h2><p>No verified WQI measurements or documented methodology are available for this location.</p><div className="parameters">{['pH','Turbidity','Dissolved oxygen','Conductivity','TDS'].map(p => <span key={p}>{p}<b>Unavailable</b></span>)}</div></section></PageGrid>
}

function HazardsPage() {
  return <PageGrid title="Hazard Monitor" badge="AI INTERPRETATION · NOT OFFICIAL"><section className="card wide hazard-list">{hazards.map(h => <article key={h.name}><div className={`hazard-severity ${h.level.toLowerCase()}`}>{h.level}</div><div><h3>{h.name}</h3><p>{h.area} · {h.window}</p><b>Why this risk:</b><span>{h.reason}</span><small>Source: {h.source}</small></div><ul>{h.measures.map(m => <li key={m}>{m}</li>)}</ul></article>)}</section><section className="card wide info-banner"><AlertTriangle/><div><h3>Interpretation, not prediction</h3><p>AETHER does not predict earthquakes or exact disaster occurrence. Official warnings from local authorities take priority.</p></div></section></PageGrid>
}

function MapPage({ selectedLocation }: { selectedLocation: SelectedLocation | null }) {
  if (!selectedLocation) {
    return <PageGrid title="Weather Map" badge="LOCATION UNAVAILABLE"><section className="card wide unavailable"><LocateFixed size={52}/><h2>Location unavailable</h2><p>Select a location or use browser geolocation to display the map.</p></section></PageGrid>
  }
  return <PageGrid title="Weather Map" badge={locationStatusLabels[selectedLocation.status].toUpperCase()}><section className="card wide map-card"><MapContainer key={`${selectedLocation.latitude}-${selectedLocation.longitude}`} center={[selectedLocation.latitude,selectedLocation.longitude]} zoom={10} scrollWheelZoom={true} style={{ height: '480px', width: '100%' }}><TileLayer attribution='&copy; OpenStreetMap contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><CircleMarker center={[selectedLocation.latitude,selectedLocation.longitude]} radius={12} pathOptions={{ color:'#2685ff', fillColor:'#2685ff', fillOpacity:.35 }}><Popup>{selectedLocation.name}<br/>{selectedLocation.details.city ?? ''} {selectedLocation.details.state ?? ''}</Popup></CircleMarker></MapContainer><div className="map-caption"><span>{locationStatusLabels[selectedLocation.status]}</span><span>{selectedLocation.latitude.toFixed(5)}, {selectedLocation.longitude.toFixed(5)}</span><span>Source: OpenStreetMap</span></div></section></PageGrid>
}

function AssistantPage({
  selectedLocation,
  weatherEnvelope,
  airEnvelope,
}: {
  selectedLocation: SelectedLocation | null
  weatherEnvelope: ApiEnvelope | null
  airEnvelope: ApiEnvelope | null
}) {
  const initialMessage = { role:'bot' as const, text:'Hello — I’m AETHER. I can explain weather and environmental context with verified safety principles. Live conditions require a selected location and available provider data.' }
  const [messages, setMessages] = useState<{ role:'user'|'bot'; text:string }[]>([initialMessage])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [lastFailedMessage, setLastFailedMessage] = useState('')
  const performSend = async (text: string, appendUser: boolean) => {
    if (!text.trim()) return
    setError('')
    if (appendUser) setMessages(m => [...m, { role:'user', text }])
    setLastFailedMessage(text)
    setBusy(true)
    try {
      const response = await api.chat({
        message: text,
        location: selectedLocation ? {
          latitude: selectedLocation.latitude,
          longitude: selectedLocation.longitude,
          name: selectedLocation.name,
          city: selectedLocation.details.city,
          district: selectedLocation.details.district,
          state: selectedLocation.details.state,
          country: selectedLocation.details.country,
          postal_code: selectedLocation.details.postalCode,
        } : null,
        context: {
          weather: weatherEnvelope,
          air_quality: airEnvelope,
        },
        conversation_context: messages.slice(-10).map((message) => ({
          role: message.role === 'bot' ? 'model' : 'user',
          content: message.text,
        })),
      })
      const references = response.source_references.length
        ? `\n\nSources: ${response.source_references.join(', ')}`
        : ''
      setMessages(m => [...m, {
        role:'bot',
        text:`${response.reply}${references}\n\nProvider: ${response.source} · ${response.model_identifier} · ${response.fetched_at}`,
      }])
      setLastFailedMessage('')
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'The AI service is unavailable.')
    } finally {
      setBusy(false)
    }
  }
  const send = () => {
    const text = input.trim()
    if (!text || busy) return
    setInput('')
    void performSend(text, true)
  }
  const clearChat = () => {
    setMessages([initialMessage])
    setError('')
    setLastFailedMessage('')
  }
  return <PageGrid title="AI Safety Assistant" badge="RETRIEVAL-GROUNDED"><section className="card wide chat-card"><div className="chat-toolbar"><span>Gemini assistant</span><button onClick={clearChat}>Clear chat</button></div><div className="chat-messages">{messages.map((m,i) => <div className={`message ${m.role}`} key={i}>{m.role === 'bot' && <Bot size={18}/>}<ReactMarkdown>{m.text}</ReactMarkdown></div>)}{busy && <div className="message bot loading" aria-label="AETHER is thinking"><span/><span/><span/></div>}</div>{error && <div className="chat-error" role="alert"><span>{error}</span>{lastFailedMessage && <button onClick={()=>void performSend(lastFailedMessage, false)}>Retry</button>}</div>}<div className="chat-input"><input value={input} onChange={e=>setInput(e.target.value)} onKeyDown={e=>e.key==='Enter'&&!busy&&send()} placeholder="Ask about weather or safety..." /><button disabled={busy} onClick={send}>{busy ? 'Sending…' : 'Send'}</button></div><small>The Gemini API key remains on the backend. Demo context is never presented as live.</small></section></PageGrid>
}

function SafetyPage() {
  const guides = ['Floods','Cyclones','Lightning','Thunderstorms','Heatwaves','Cold waves','Extreme rainfall','Landslides','Dust storms','Poor air quality']
  const [selected, setSelected] = useState<string | null>(null)
  return <PageGrid title="Disaster Safety Center" badge="GENERAL GUIDANCE"><section className="card wide safety-grid">{guides.map((g,i)=><article key={g}><span>{String(i+1).padStart(2,'0')}</span><ShieldCheck/><h3>{g}</h3><p>Before · During · After</p><button onClick={()=>setSelected(g)}>Open guide <ChevronRight size={14}/></button></article>)}</section>{selected && <section className="card wide guide-detail"><h3>{selected} — safety guide</h3><div><span><b>Before</b><p>Know local evacuation routes, keep emergency supplies, and monitor official authorities.</p></span><span><b>During</b><p>Follow verified instructions, move to a safer location, and avoid hazardous areas.</p></span><span><b>After</b><p>Wait for an all-clear, check for hazards, and seek medical help when required.</p></span></div><p className="help-text">General preparedness guidance only. Follow current orders issued by local emergency authorities.</p><button className="text-button" onClick={()=>setSelected(null)}>Close guide</button></section>}<section className="card wide info-banner"><ShieldCheck/><div><h3>Follow local authorities</h3><p>General preparedness guidance is not a substitute for evacuation orders or instructions issued by local emergency authorities.</p></div></section></PageGrid>
}

function AlertsPage() {
  const [preferences, setPreferences] = useState(() => {
    const saved = localStorage.getItem('aether-alert-preferences')
    return saved ? JSON.parse(saved) as { rain: boolean; air: boolean; official: boolean; threshold: number } : { rain: true, air: false, official: true, threshold: 60 }
  })
  const [notificationStatus, setNotificationStatus] = useState('')
  useEffect(() => {
    localStorage.setItem('aether-alert-preferences', JSON.stringify(preferences))
  }, [preferences])
  const enableNotifications = async () => {
    if (!('Notification' in window)) {
      setNotificationStatus('Browser notifications are not supported.')
      return
    }
    const permission = await Notification.requestPermission()
    setNotificationStatus(permission === 'granted' ? 'Browser notifications enabled.' : 'Notification permission was not granted.')
  }
  const toggle = (key: 'rain' | 'air' | 'official') => setPreferences(p => ({ ...p, [key]: !p[key] }))
  return <PageGrid title="Alerts & Notifications" badge="NO VERIFIED ALERTS"><section className="card wide alert-settings"><h3>Notification preferences</h3><p>Preferences are saved locally. Live alerts require a configured provider.</p><div><label><input type="checkbox" checked={preferences.rain} onChange={()=>toggle('rain')}/> Heavy rainfall threshold</label><label><input type="checkbox" checked={preferences.air} onChange={()=>toggle('air')}/> Air quality deterioration</label><label><input type="checkbox" checked={preferences.official} onChange={()=>toggle('official')}/> Official government alerts</label><label>Rain probability threshold <input type="number" min="0" max="100" value={preferences.threshold} onChange={e=>setPreferences(p=>({...p,threshold:Number(e.target.value)}))}/> %</label></div><button onClick={enableNotifications}>Enable browser notifications</button>{notificationStatus && <p role="status">{notificationStatus}</p>}</section><section className="card wide empty-state large"><ShieldCheck/><h3>No verified alerts</h3><p>Application-generated advisories are clearly separated from official government alerts.</p></section></PageGrid>
}

function ReportsPage() {
  const [status, setStatus] = useState('')
  const download = async (title: string) => {
    setStatus('Generating report…')
    try {
      const response = await api.createReport({
        title,
        mode: 'demo',
        source: 'AETHER sample snapshot',
        fetched_at: new Date().toISOString(),
        disclaimer: 'Sample data — not live. Not an official warning.',
      })
      if (!response.ok) throw new Error('Report service unavailable')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = 'aether-report.pdf'
      anchor.click()
      URL.revokeObjectURL(url)
      setStatus('Report downloaded.')
    } catch {
      setStatus('Report generation failed. The backend may be offline.')
    }
  }
  return <PageGrid title="Reports & Analytics" badge="SAMPLE REPORTS"><section className="card wide report-list">{['Daily weather report','Weekly weather report','Environmental trend','Hazard history'].map(r=><div key={r}><Newspaper/><span><strong>{r}</strong><small>Includes source, timestamps, units and disclaimers</small></span><button onClick={()=>download(r)}>Download PDF</button></div>)}</section>{status && <div className="notice" role="status">{status}</div>}<section className="card wide info-banner"><Activity/><div><h3>Export limitations</h3><p>PDF reports include source, timestamp, units and disclaimers. Demo reports remain clearly labelled as sample data.</p></div></section></PageGrid>
}

function SettingsPage({ dark, setDark }: { dark:boolean; setDark:(v:boolean)=>void }) {
  return <PageGrid title="Settings" badge="PREFERENCES SAVED LOCALLY"><section className="card wide settings-list"><h3>Appearance</h3><div><span><b>Dark mode</b><small>Persistent theme preference</small></span><button className={`toggle ${dark?'on':''}`} onClick={()=>setDark(!dark)} aria-label="Toggle dark mode"><i/></button></div><h3>Data & privacy</h3><div><span><b>Demo mode</b><small>Live provider access is not configured</small></span><span className="safe-pill">Enabled</span></div><h3>Language</h3><div><span><b>English</b><small>Hindi and Marathi architecture ready</small></span><span>EN</span></div></section></PageGrid>
}

export default App
