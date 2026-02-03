import { useState, useEffect, useRef, useCallback } from 'react'

const COMPANY = 'NextGen AI Solutions'
const TAGLINE = 'Powered by Smart Voice Intelligence'

// Inventory: product key -> price per kg (match only these keys; never add raw voice text)
const INVENTORY = {
  chawal: 300,
  mirch: 800,
  haldi: 400,
  chini: 150,
  namak: 60,
  dhaniya: 500,
}

// Quantity: regex-matched words -> value (Urdu/English)
const QTY_MAP = {
  aadha: 0.5, adha: 0.5, aada: 0.5, half: 0.5,
  paao: 0.25, pao: 0.25, quarter: 0.25,
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, four: 4, paanch: 5, five: 5,
  dedh: 1.5, dhai: 1.5, 'one and half': 1.5,
}

// Display names for receipt (capitalized) – only matched product names
const INVENTORY_NAMES = {
  chawal: 'Chawal',
  mirch: 'Lal Mirch',
  haldi: 'Haldi',
  chini: 'Chini',
  namak: 'Namak',
  dhaniya: 'Dhaniya',
}

// Multi-language keywords for matching (English + Urdu). For matching only.
const INVENTORY_KEYWORDS = {
  chawal: ['chawal', 'rice', 'چاول'],
  mirch: ['mirch', 'red chili', 'لال مرچ', 'مرچ'],
  haldi: ['haldi', 'turmeric', 'ہلدی'],
  chini: ['chini', 'sugar', 'چینی'],
  namak: ['namak', 'salt', 'نمک'],
  dhaniya: ['dhania', 'dhaniya', 'coriander', 'دھنیا'],
}

// Urdu number/unit words -> value or Latin so parser can match (Step A)
const URDU_NUMBER_MAP = [
  ['ایک', '1'], ['دو', '2'], ['آدھا', '0.5'], ['کلو', ' kilo '], ['کے جی', ' kg '],
]

function normalizeUrduForParser(text) {
  if (!text || typeof text !== 'string') return ''
  let t = text.trim().replace(/\s+/g, ' ')
  for (const [urdu, repl] of URDU_NUMBER_MAP) {
    t = t.split(urdu).join(repl)
  }
  return t.trim().replace(/\s+/g, ' ')
}

function generateBillId() {
  const y = new Date().getFullYear()
  const n = Math.floor(Math.random() * 900) + 100
  return `#AI-${y}-${String(n).padStart(3, '0')}`
}

// Split by comma, 'aur', 'and', 'ji', 'hai' so each part can be parsed separately (voice & manual)
function splitBulkInput(text) {
  if (!text || typeof text !== 'string') return []
  const t = text.trim().replace(/\s+/g, ' ')
  if (!t.length) return []
  const parts = t.split(/\s*,\s*|\s+aur\s+|\s+and\s+|\s+ji\s+|\s+hai\s+/i)
  return parts.map((s) => s.trim()).filter(Boolean)
}

// Filler words to strip before matching product (units, quantity words, Urdu/English fillers)
const FILLER_WORDS = /\b(kilo|kg|aik|ek|one|do|two|teen|three|four|five|aadha|adha|paao|paanch|char|half|quarter|dedh|dhai|aur|and|ji|hai)\b/gi

// Step B: Check if any inventory keyword (English or Urdu) exists inside transcript. Trim + lowercase for English.
function findProductInText(text) {
  const t = text.trim().replace(/\s+/g, ' ')
  const tLower = t.toLowerCase()
  const cleaned = tLower.replace(FILLER_WORDS, ' ').replace(/\b\d+(?:\.\d+)?\b/g, ' ').replace(/\s+/g, ' ').trim()

  for (const key of Object.keys(INVENTORY)) {
    if (tLower.includes(key)) return key
  }
  const keywordEntries = Object.entries(INVENTORY_KEYWORDS).sort((a, b) => {
    const maxLenA = Math.max(...a[1].map((k) => k.length))
    const maxLenB = Math.max(...b[1].map((k) => k.length))
    return maxLenB - maxLenA
  })
  for (const [key, keywords] of keywordEntries) {
    for (const kw of keywords) {
      if (cleaned.includes(kw) || t.includes(kw) || (cleaned.length >= 1 && kw.includes(cleaned))) return key
    }
  }
  return null
}

// Extract quantity: regex for number (e.g. 2) or words like Aadha (0.5), Ek (1), Do (2), Teen (3)
function parseQuantityFromText(text) {
  const t = text.toLowerCase().replace(/\s+/g, ' ')
  // Regex: number before "kilo" or "kg" – e.g. "Do kilo", "2 kilo", "1.5 kg"
  const numKilo = t.match(/(\d+(?:\.\d+)?)\s*(?:kilo|kg)/i)
  if (numKilo) return parseFloat(numKilo[1])

  for (const [word, qty] of Object.entries(QTY_MAP)) {
    const re = new RegExp(`\\b${word}\\s*(?:kilo|kg)?`, 'i')
    if (re.test(t)) return qty
  }
  if (/\b(kilo|kg)\s+/i.test(t)) return 1
  return 1 // no number/aadha mentioned -> default 1
}

// Returns parsed row only if product matched. Qty from number/Urdu words or default 1. Rate from inventory, Subtotal = Qty * Rate.
function parseOneSegment(text) {
  if (!text || typeof text !== 'string') return null
  const normalized = normalizeUrduForParser(text)
  const clean = normalized.trim().toLowerCase().replace(/\s+/g, ' ')
  const productKey = findProductInText(normalized.trim())
  if (!productKey) return null

  const qty = parseQuantityFromText(clean)
  const rate = INVENTORY[productKey]
  const productName = INVENTORY_NAMES[productKey] || productKey
  const subtotal = qty * rate

  return { productName, qty, price: rate, subtotal }
}

function useLiveClock() {
  const [time, setTime] = useState(() => new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }))
  useEffect(() => {
    const id = setInterval(() => {
      setTime(new Date().toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }))
    }, 1000)
    return () => clearInterval(id)
  }, [])
  return time
}

function useSpeechRecognition(onResult, lang = 'en-US') {
  const [isListening, setIsListening] = useState(false)
  const [error, setError] = useState(null)
  const recognitionRef = useRef(null)
  const userStoppedRef = useRef(false)

  const start = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      setError('Speech recognition not supported in this browser.')
      return
    }
    setError(null)
    userStoppedRef.current = false
    const rec = new SpeechRecognition()
    rec.continuous = true
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.lang = lang
    rec.onresult = (e) => {
      const result = e.results[e.results.length - 1]
      const transcript = (result && result[0] && result[0].transcript != null)
        ? String(result[0].transcript)
        : ''
      console.log('Voice Heard:', transcript)
      const normalized = transcript.trim().toLowerCase().replace(/\s+/g, ' ')
      if (normalized) onResult(normalized)
    }
    rec.onerror = (e) => {
      if (e.error !== 'aborted') setError(e.error)
    }
    rec.onend = () => {
      if (userStoppedRef.current) {
        setIsListening(false)
        return
      }
      try {
        rec.start()
      } catch (_) {
        setIsListening(false)
      }
    }
    recognitionRef.current = rec
    rec.start()
    setIsListening(true)
  }, [lang, onResult])

  const stop = useCallback(() => {
    userStoppedRef.current = true
    if (recognitionRef.current) {
      recognitionRef.current.abort()
      recognitionRef.current = null
    }
    setIsListening(false)
  }, [])

  useEffect(() => () => { if (recognitionRef.current) recognitionRef.current.abort() }, [])
  return { isListening, error, start, stop }
}

// Bulk: split by aur/and/comma, parse each segment, add all matched rows in one update. Alert once if any segment not found.
function tryAddItemsFromText(text, setItems) {
  if (!text || typeof text !== 'string') return 0
  const trimmed = text.trim()
  if (!trimmed.length) return 0
  const segments = splitBulkInput(trimmed)
  if (segments.length === 0) return 0
  const newRows = []
  const notFound = []
  for (const segment of segments) {
    const parsed = parseOneSegment(segment)
    if (parsed) {
      newRows.push({ id: crypto.randomUUID(), ...parsed })
    } else {
      notFound.push(segment)
    }
  }
  if (newRows.length > 0) setItems((prev) => [...prev, ...newRows])
  if (notFound.length > 0) window.alert('Item not found: ' + notFound.join(', '))
  return newRows.length
}

export default function App() {
  const [billId] = useState(() => generateBillId())
  const [items, setItems] = useState([])
  const [lang, setLang] = useState('en-US')
  const [lastTranscript, setLastTranscript] = useState('')
  const [manualInput, setManualInput] = useState('')
  const clock = useLiveClock()
  const dateStr = new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

  const addItemToBill = useCallback((text) => {
    console.log('Heard Raw:', text)
    tryAddItemsFromText(text, setItems)
  }, [])

  const handleVoiceResult = useCallback((text) => {
    console.log('[Voice] Heard:', text)
    setLastTranscript(text)
    addItemToBill(text)
  }, [addItemToBill])

  const handleManualSubmit = (e) => {
    e.preventDefault()
    const added = tryAddItemsFromText(manualInput, setItems)
    if (added > 0) setManualInput('')
  }

  const { isListening, error, start, stop } = useSpeechRecognition(handleVoiceResult, lang)

  const toggleMic = () => {
    if (isListening) stop()
    else start()
  }

  const removeItem = (id) => setItems((prev) => prev.filter((i) => i.id !== id))
  const clearBill = () => setItems([])

  const grandTotal = items.reduce((sum, i) => sum + (i.subtotal || 0), 0)

  const handlePrint = () => window.print()

  const handleDownloadPdf = async () => {
    try {
      const el = document.getElementById('receipt-box')
      if (!el) { window.print(); return }
      const html2canvas = (await import('html2canvas')).default
      const { jsPDF } = await import('jspdf')
      const canvas = await html2canvas(el, { scale: 2, useCORS: true, logging: false, backgroundColor: '#ffffff' })
      const imgData = canvas.toDataURL('image/png')
      const w = 80
      const h = (canvas.height * w) / canvas.width
      const pdf = new jsPDF({ unit: 'mm', format: [80, Math.max(200, h)] })
      pdf.addImage(imgData, 'PNG', 0, 0, w, h)
      pdf.save(`receipt-${billId.replace('#', '')}.pdf`)
    } catch {
      window.print()
    }
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 text-slate-100 flex flex-col items-center p-3 sm:p-4 md:p-6 safe-area-pb no-print">
      {/* App header / nav - hidden when printing */}
      <header className="w-full max-w-2xl text-center mb-4 no-print">
        <h1 className="font-tech font-bold text-xl sm:text-2xl md:text-3xl tracking-wide text-emerald-300">
          {COMPANY}
        </h1>
        <p className="font-tech text-xs sm:text-sm text-emerald-400/90 tracking-widest mt-0.5">
          {TAGLINE}
        </p>
        <div className="flex flex-wrap justify-center gap-3 sm:gap-6 mt-3 text-xs sm:text-sm text-slate-400">
          <span>{dateStr}</span>
          <span className="font-mono text-emerald-400">{clock}</span>
          <span className="font-mono text-amber-400/90">{billId}</span>
        </div>
      </header>

      <div className="flex gap-2 mb-3 no-print">
        <button
          type="button"
          onClick={() => setLang('en-US')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${lang === 'en-US' ? 'bg-emerald-600 text-white' : 'bg-slate-700/50 text-slate-400'}`}
        >
          English
        </button>
        <button
          type="button"
          onClick={() => setLang('ur-PK')}
          className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${lang === 'ur-PK' ? 'bg-emerald-600 text-white' : 'bg-slate-700/50 text-slate-400'}`}
        >
          اردو
        </button>
      </div>

      {/* Receipt box - B&W for clean print */}
      <div
        id="receipt-box"
        className="w-full max-w-2xl overflow-hidden rounded-xl border-2 border-slate-300 bg-white text-black shadow-xl print:border-0 print:shadow-none print:max-w-[80mm] print:mx-auto"
      >
        {/* Receipt top: Left = Name + Tagline, Right = Bill #, Date, Time */}
        <div className="receipt-header px-4 pt-4 pb-3 border-b border-slate-400 flex flex-wrap justify-between items-start gap-3">
          <div className="text-left">
            <h2 className="text-lg font-tech font-bold tracking-tight text-black">
              {COMPANY}
            </h2>
            <p className="text-[10px] text-slate-600 mt-0.5">{TAGLINE}</p>
          </div>
          <div className="text-right text-xs text-slate-700 space-y-0.5">
            <p>Bill # {billId}</p>
            <p>Date: {dateStr}</p>
            <p>Time: {clock}</p>
          </div>
        </div>

        {/* Receipt table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse receipt-table border border-slate-300">
            <thead>
              <tr className="border-b-2 border-slate-700 bg-slate-100">
                <th className="text-xs font-semibold py-2 px-2 text-black border-b border-r border-slate-400">Product</th>
                <th className="text-xs font-semibold py-2 px-2 text-black w-16 border-b border-r border-slate-400">Qty</th>
                <th className="text-xs font-semibold py-2 px-2 text-black w-20 border-b border-r border-slate-400">Price</th>
                <th className="text-xs font-semibold py-2 px-2 text-black w-20 border-b border-slate-400">Subtotal</th>
                <th className="w-8 no-print border-b border-slate-400" />
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-slate-500 text-sm py-6 text-center border-b border-slate-300">
                    Type or say e.g. &quot;2 kilo chawal&quot; or &quot;Aadha kilo mirch&quot;
                  </td>
                </tr>
              )}
              {items.map((row) => (
                <tr key={row.id} className="border-b border-slate-300">
                  <td className="py-1.5 px-2 text-sm text-black border-r border-slate-300">{row.productName}</td>
                  <td className="py-1.5 px-2 text-sm font-mono border-r border-slate-300">{row.qty}</td>
                  <td className="py-1.5 px-2 text-sm font-mono border-r border-slate-300">{row.price}</td>
                  <td className="py-1.5 px-2 text-sm font-mono font-semibold">{row.subtotal}</td>
                  <td className="py-1.5 px-1 no-print border-slate-300">
                    <button
                      type="button"
                      onClick={() => removeItem(row.id)}
                      className="text-red-600 hover:text-red-700 text-lg leading-none"
                      aria-label="Remove"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Receipt bottom - Grand Total + Thank you */}
        {items.length > 0 && (
          <div className="receipt-footer px-4 py-3 border-t-2 border-slate-800 bg-slate-100">
            <p className="text-sm font-bold flex justify-between">
              <span>Grand Total:</span>
              <span>{grandTotal}</span>
            </p>
            <p className="text-center text-sm text-slate-700 mt-3">Thank you for your purchase!</p>
          </div>
        )}
      </div>

      {/* Last transcript & error - no-print */}
      {lastTranscript && (
        <p className="mt-2 text-xs text-slate-400 max-w-2xl truncate no-print">Heard: {lastTranscript}</p>
      )}
      {error && <p className="mt-2 text-sm text-red-400 no-print">Voice: {error}</p>}

      {/* Action buttons - no-print: Print & Download PDF side-by-side, then Clear */}
      <div className="flex flex-wrap gap-3 mt-4 no-print justify-center">
        <button
          type="button"
          onClick={handlePrint}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm"
        >
          Print Receipt
        </button>
        <button
          type="button"
          onClick={handleDownloadPdf}
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-sm"
        >
          Download PDF
        </button>
        <button
          type="button"
          onClick={clearBill}
          className="px-4 py-2 rounded-lg bg-slate-600 hover:bg-slate-500 text-white font-medium text-sm"
        >
          Clear
        </button>
      </div>

      {/* Manual input - same parsing as voice; cleared after add */}
      <form onSubmit={handleManualSubmit} className="w-full max-w-2xl mt-6 no-print">
        <input
          type="text"
          value={manualInput}
          onChange={(e) => setManualInput(e.target.value)}
          placeholder="Type here (e.g., 2kg chawal, 1kg haldi, aur 3kg chini) and press Enter"
          className="w-full min-h-[48px] sm:min-h-[44px] px-4 py-3 text-base bg-slate-800/80 border border-slate-600 rounded-xl text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500"
          autoComplete="off"
          aria-label="Type item and press Enter"
        />
      </form>

      {/* Mic button - emerald glow when listening */}
      <div className="mt-4 sm:mt-6 flex flex-col items-center no-print">
        <button
          type="button"
          onClick={toggleMic}
          className={`relative w-14 h-14 sm:w-16 sm:h-16 rounded-full flex items-center justify-center transition-all duration-300 ${isListening ? 'bg-emerald-500 shadow-[0_0_30px_rgba(16,185,129,0.7),0_0_60px_rgba(16,185,129,0.4)] animate-pulse-glow-emerald' : 'bg-emerald-700 hover:bg-emerald-600'}`}
          aria-label={isListening ? 'Stop listening' : 'Start voice input'}
        >
          {isListening && (
            <>
              <span className="mic-ring mic-ring-1 mic-ring-emerald" />
              <span className="mic-ring mic-ring-2 mic-ring-emerald" />
              <span className="mic-ring mic-ring-3 mic-ring-emerald" />
            </>
          )}
          <svg className="w-6 h-6 sm:w-7 sm:h-7 text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z" />
          </svg>
        </button>
        <span className="mt-2 text-xs text-slate-400 font-tech">
          {isListening ? 'Listening...' : 'Tap to speak'}
        </span>
      </div>
    </div>
  )
}
