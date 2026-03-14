import { useState, useRef, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Mic, MicOff, Volume2, Copy, Trash2, ArrowRight,
  CheckCheck, Globe, ChevronDown, X, History, Languages,
  ArrowLeftRight, Sparkles, Radio, Hand, MessageSquare,
  Briefcase, Coffee, Star, Send, BookOpen, RefreshCw
} from 'lucide-react'

const LANGUAGES = [
  { code: 'te-IN', name: 'Telugu',    native: 'తెలుగు',    api: 'te' },
  { code: 'hi-IN', name: 'Hindi',     native: 'हिन्दी',    api: 'hi' },
  { code: 'ta-IN', name: 'Tamil',     native: 'தமிழ்',     api: 'ta' },
  { code: 'kn-IN', name: 'Kannada',   native: 'ಕನ್ನಡ',    api: 'kn' },
  { code: 'ml-IN', name: 'Malayalam', native: 'മലയാളം',   api: 'ml' },
  { code: 'bn-IN', name: 'Bengali',   native: 'বাংলা',     api: 'bn' },
  { code: 'mr-IN', name: 'Marathi',   native: 'मराठी',    api: 'mr' },
  { code: 'gu-IN', name: 'Gujarati',  native: 'ગુજરાતી',  api: 'gu' },
  { code: 'pa-IN', name: 'Punjabi',   native: 'ਪੰਜਾਬੀ',  api: 'pa' },
  { code: 'or-IN', name: 'Odia',      native: 'ଓଡ଼ିଆ',   api: 'or' },
  { code: 'ur-IN', name: 'Urdu',      native: 'اردو',      api: 'ur' },
  { code: 'as-IN', name: 'Assamese',  native: 'অসমীয়া',  api: 'as' },
]

const REPLY_STYLES = [
  { id: 'professional', label: 'Professional', icon: Briefcase, color: '#3b82f6' },
  { id: 'friendly',     label: 'Friendly',     icon: Coffee,    color: '#10b981' },
  { id: 'formal',       label: 'Formal',       icon: Star,      color: '#8b5cf6' },
]

const PRACTICE_SENTENCES = [
  "Good morning, how are you today?",
  "I would like to introduce myself.",
  "Could you please repeat that more slowly?",
  "Thank you for your time and consideration.",
  "I have five years of work experience.",
  "Nice to meet you, it is a pleasure.",
  "Can you please explain this in more detail?",
  "I completely understand what you mean.",
  "Let me think about that for a moment.",
  "I am looking forward to working with you.",
  "The meeting is scheduled for tomorrow morning.",
  "Could you please send me the report by email?",
  "I will get back to you as soon as possible.",
  "We need to discuss this further in our next meeting.",
]

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
const MIC_MODES = [
  { id: 'tap',  label: 'Tap',  icon: Mic,   tip: 'Tap to start, tap to stop' },
  { id: 'hold', label: 'Hold', icon: Hand,  tip: 'Press & hold while speaking' },
  { id: 'live', label: 'Live', icon: Radio, tip: 'Continuous — for meetings' },
]

async function translateText(text, from, to) {
  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${from}|${to}`
    const res = await fetch(url)
    const data = await res.json()
    if (data.responseStatus === 200) return data.responseData.translatedText
    throw new Error(data.responseDetails || 'Translation failed')
  } catch {
    throw new Error('Translation failed. Check your internet connection.')
  }
}

async function refineEnglish(text) {
  const fr = await translateText(text, 'en', 'fr')
  return translateText(fr, 'fr', 'en')
}

// Generate smart replies using Pollinations.ai (free, no API key)
// If draft provided → refines the user's own draft into 3 polished versions
async function generateReplies(message, style, draft = '') {
  const styleGuide = {
    professional: 'professional and concise, suitable for LinkedIn or work emails',
    friendly: 'warm, friendly and conversational',
    formal: 'formal, respectful and structured',
  }

  const prompt = draft
    ? `Message/question I received: "${message}"
My rough draft reply: "${draft}"

Refine my draft into 3 polished ${styleGuide[style]} versions. Keep my core idea but make it sound natural and well-written.
Output only 3 replies as a numbered list:
1. [reply]
2. [reply]
3. [reply]`
    : `Generate exactly 3 ${styleGuide[style]} reply options for this message: "${message}".
Output only the 3 replies as a numbered list:
1. [reply]
2. [reply]
3. [reply]`

  const res = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      messages: [{ role: 'user', content: prompt }],
      seed: Math.floor(Math.random() * 9999)
    })
  })
  if (!res.ok) throw new Error('AI service unavailable. Try again.')
  const data = await res.json()
  const text = data.choices?.[0]?.message?.content || ''
  const lines = text.split('\n').map(l => l.trim()).filter(l => /^[1-3][\.\)]\s/.test(l))
  if (lines.length === 0) throw new Error('Could not parse replies. Try again.')
  return lines.map(l => l.replace(/^[1-3][\.\)]\s*/, '').trim())
}

async function fixGrammar(text) {
  const res = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      messages: [{ role: 'user', content: `You are an English teacher helping a Telugu speaker improve their English. Fix the grammar, spelling and style of this text. Reply ONLY in this exact format:\nCORRECTED: [the fully corrected version]\nTIPS:\n• [tip 1]\n• [tip 2]\n• [tip 3]\n\nText: "${text}"` }],
      seed: Math.floor(Math.random() * 9999)
    })
  })
  if (!res.ok) throw new Error('AI service unavailable. Try again.')
  const data = await res.json()
  const content = data.choices?.[0]?.message?.content || ''
  const corrected = content.match(/CORRECTED:\s*(.+?)(?=\nTIPS:|$)/s)?.[1]?.trim() || content
  const tips = content.match(/TIPS:\s*([\s\S]+)/)?.[1]?.trim() || ''
  return { corrected, tips }
}

async function getVocab(word) {
  const res = await fetch('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'openai',
      messages: [{ role: 'user', content: `Explain the English word or phrase "${word}" for a Telugu speaker learning English. Reply in this exact format:\nMEANING: [simple 1-sentence definition]\nEXAMPLE1: [simple example sentence]\nEXAMPLE2: [another example sentence]\nTELUGU: [Telugu meaning]\nSYNONYMS: [3-4 similar words]\nLEVEL: [Beginner or Intermediate or Advanced]` }],
      seed: Math.floor(Math.random() * 9999)
    })
  })
  if (!res.ok) throw new Error('AI service unavailable. Try again.')
  const data = await res.json()
  const content = data.choices?.[0]?.message?.content || ''
  const parse = (key) => content.match(new RegExp(`${key}:\\s*(.+?)(?=\\n[A-Z]+:|$)`, 's'))?.[1]?.trim() || ''
  return {
    meaning: parse('MEANING'), example1: parse('EXAMPLE1'), example2: parse('EXAMPLE2'),
    telugu: parse('TELUGU'), synonyms: parse('SYNONYMS'), level: parse('LEVEL')
  }
}

function comparePronunciation(target, spoken) {
  const norm = s => s.toLowerCase().replace(/[^a-z\s']/g, '').trim()
  const tw = norm(target).split(/\s+/)
  const sw = norm(spoken).split(/\s+/)
  const words = tw.map((w, i) => ({ word: w, correct: sw[i] === w }))
  const score = tw.length ? Math.round(words.filter(w => w.correct).length / tw.length * 100) : 0
  return { words, score, spoken }
}

const TASK_POOL = [
  { type: 'speak',   prompt: 'Good morning, how are you today?',                       instruction: 'Say this greeting out loud' },
  { type: 'speak',   prompt: 'I would like to introduce myself.',                      instruction: 'Practice this introduction' },
  { type: 'speak',   prompt: 'Thank you for your time and consideration.',             instruction: 'Say this politely and clearly' },
  { type: 'speak',   prompt: 'I am looking forward to working with you.',              instruction: 'Practice this professional phrase' },
  { type: 'speak',   prompt: 'Could you please repeat that more slowly?',             instruction: 'Practice asking for repetition' },
  { type: 'speak',   prompt: 'I have five years of work experience.',                  instruction: 'Introduce your experience' },
  { type: 'speak',   prompt: 'We need to discuss this in our next meeting.',           instruction: 'Practice this office phrase' },
  { type: 'grammar', prompt: 'Yesterday I am go to market and buyed some vegetable.', instruction: 'Fix the grammar errors' },
  { type: 'grammar', prompt: 'She don\'t knows the answer of this question.',         instruction: 'Correct subject-verb agreement' },
  { type: 'grammar', prompt: 'I has been working here since 3 years.',                instruction: 'Fix the tense error' },
  { type: 'grammar', prompt: 'My self is Suresh, I am from Chirala city.',            instruction: 'Fix this self-introduction' },
  { type: 'grammar', prompt: 'He go to office everyday and do hard work.',            instruction: 'Correct the verb forms' },
  { type: 'vocab',   prompt: 'perseverance',   instruction: 'Learn this important word' },
  { type: 'vocab',   prompt: 'professional',   instruction: 'Understand this work-life word' },
  { type: 'vocab',   prompt: 'achievement',    instruction: 'Learn to talk about success' },
  { type: 'vocab',   prompt: 'collaborate',    instruction: 'Learn this teamwork word' },
  { type: 'vocab',   prompt: 'opportunity',    instruction: 'Practice using this word' },
  { type: 'vocab',   prompt: 'confidence',     instruction: 'Build your vocabulary' },
]

function getDailyTasks() {
  const today = new Date().toDateString()
  let seed = today.split('').reduce((a, c) => a + c.charCodeAt(0), 0)
  const pool = [...TASK_POOL]
  for (let i = pool.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) & 0x7fffffff
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, 5).map((t, i) => ({ ...t, id: `${today}-${i}` }))
}

export default function App() {
  const [activeTab, setActiveTab] = useState('translate') // 'translate' | 'reply' | 'learn'
  const [learnTab, setLearnTab] = useState('grammar')
  // Grammar fix
  const [grammarInput, setGrammarInput]     = useState('')
  const [grammarResult, setGrammarResult]   = useState(null)
  const [grammarLoading, setGrammarLoading] = useState(false)
  const [grammarError, setGrammarError]     = useState('')
  const [grammarMicOn, setGrammarMicOn]     = useState(false)
  const [grammarInterim, setGrammarInterim] = useState('')
  const grammarRecRef = useRef(null)
  // Pronunciation
  const [sentenceIdx, setSentenceIdx]         = useState(0)
  const [customSentence, setCustomSentence]   = useState('')
  const [useCustom, setUseCustom]             = useState(false)
  const [practiceResult, setPracticeResult]   = useState(null)
  const [practiceListening, setPracticeListening] = useState(false)
  const [practiceInterim, setPracticeInterim] = useState('')
  const practiceRecRef = useRef(null)
  // Vocabulary
  const [vocabInput, setVocabInput]   = useState('')
  const [vocabResult, setVocabResult] = useState(null)
  const [vocabLoading, setVocabLoading] = useState(false)
  const [vocabError, setVocabError]   = useState('')
  // Daily Tasks
  const [dailyTasks]        = useState(() => getDailyTasks())
  const [completedTasks, setCompletedTasks] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bhasha-completed') || '{}') } catch { return {} }
  })
  const [streak, setStreak] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bhasha-streak') || '{"days":0,"last":""}') } catch { return { days: 0, last: '' } }
  })
  const [lang, setLang] = useState(LANGUAGES[0])
  const [showLangPicker, setShowLangPicker] = useState(false)
  const [reverseMode, setReverseMode] = useState(false)
  const [micMode, setMicMode] = useState('tap')

  // Translate tab state
  const [inputText, setInputText]     = useState('')
  const [translation, setTranslation] = useState('')
  const [refinedText, setRefinedText] = useState('')
  const [interimText, setInterimText] = useState('')
  const [liveSegments, setLiveSegments] = useState([])
  const [liveInterim, setLiveInterim]   = useState('')
  const liveActiveRef   = useRef(false)
  const liveBufferRef   = useRef('')
  const liveBufferTimer = useRef(null)

  // Smart Reply tab state
  const [replyInput, setReplyInput]   = useState('')
  const [replyDraft, setReplyDraft]   = useState('')
  const [replyStyle, setReplyStyle]   = useState('professional')
  const [replies, setReplies]         = useState([])      // string[]
  const [isGenerating, setIsGenerating] = useState(false)
  const [replyError, setReplyError]   = useState('')
  const [translatedReplies, setTranslatedReplies] = useState({}) // {idx: text}
  const [translatingIdx, setTranslatingIdx] = useState(null)
  const [copiedReply, setCopiedReply] = useState(null) // idx

  const [isListening, setIsListening]     = useState(false)
  const [isSpeaking, setIsSpeaking]       = useState(false)
  const [isTranslating, setIsTranslating] = useState(false)
  const [isRefining, setIsRefining]       = useState(false)
  const [error, setError]     = useState('')
  const [copied, setCopied]   = useState(false)
  const [copiedRefined, setCopiedRefined] = useState(false)
  const [history, setHistory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('bhasha-history') || '[]') } catch { return [] }
  })
  const [showHistory, setShowHistory] = useState(false)
  const [installPrompt, setInstallPrompt] = useState(null)
  const [installed, setInstalled]         = useState(false)

  const recognitionRef = useRef(null)
  const hasRecognition = !!SpeechRecognition
  const [micPermission, setMicPermission] = useState('unknown') // 'unknown'|'granted'|'denied'

  // Request mic permission via getUserMedia — required before SpeechRecognition works in PWA/installed apps
  const requestMicPermission = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach(t => t.stop()) // release stream — we just needed the permission
      setMicPermission('granted')
      return true
    } catch {
      setMicPermission('denied')
      return false
    }
  }, [])

  const micLang        = reverseMode ? 'en-US'    : lang.code
  const micLabel       = reverseMode ? 'English'  : lang.name
  const fromApi        = reverseMode ? 'en'       : lang.api
  const toApi          = reverseMode ? lang.api   : 'en'
  const outputLabel    = reverseMode ? `${lang.native} (${lang.name})` : 'English'
  const outputLangCode = reverseMode ? lang.code  : 'en-US'
  const isOutputRTL    = reverseMode && lang.code === 'ur-IN'

  // ── Translate ────────────────────────────────────────────
  const handleTranslate = useCallback(async (text) => {
    if (!text.trim()) return
    setError(''); setRefinedText(''); setIsTranslating(true)
    try {
      const result = await translateText(text.trim(), fromApi, toApi)
      setTranslation(result)
      const entry = { id: Date.now(), mode: reverseMode ? 'reverse' : 'normal',
        from: reverseMode ? 'English' : lang.name, to: reverseMode ? lang.name : 'English',
        original: text.trim(), translated: result }
      setHistory(prev => { const next = [entry, ...prev].slice(0, 20); localStorage.setItem('bhasha-history', JSON.stringify(next)); return next })
    } catch (e) { setError(e.message) }
    finally { setIsTranslating(false) }
  }, [lang, reverseMode, fromApi, toApi])

  const translateLiveSegment = useCallback(async (id, text) => {
    try {
      const result = await translateText(text.trim(), fromApi, toApi)
      setLiveSegments(prev => prev.map(s => s.id === id ? { ...s, translated: result, done: true } : s))
    } catch {
      setLiveSegments(prev => prev.map(s => s.id === id ? { ...s, translated: '⚠ Translation failed', done: true } : s))
    }
  }, [fromApi, toApi])

  // ── Refine ───────────────────────────────────────────────
  const handleRefine = async () => {
    if (!translation || reverseMode) return
    setIsRefining(true); setError('')
    try { setRefinedText(await refineEnglish(translation)) }
    catch { setError('Refinement failed. Try again.') }
    finally { setIsRefining(false) }
  }

  // ── Smart Replies ────────────────────────────────────────
  const handleGenerateReplies = async () => {
    if (!replyInput.trim()) return
    setIsGenerating(true); setReplyError(''); setReplies([]); setTranslatedReplies({})
    try { setReplies(await generateReplies(replyInput.trim(), replyStyle, replyDraft.trim())) }
    catch (e) { setReplyError(e.message) }
    finally { setIsGenerating(false) }
  }

  const handleTranslateReply = async (idx, text) => {
    if (translatedReplies[idx]) return
    setTranslatingIdx(idx)
    try {
      const result = await translateText(text, 'en', lang.api)
      setTranslatedReplies(prev => ({ ...prev, [idx]: result }))
    } catch { /* ignore */ }
    finally { setTranslatingIdx(null) }
  }

  // ── Learn English handlers ───────────────────────────────
  const handleFixGrammar = async () => {
    if (!grammarInput.trim()) return
    setGrammarLoading(true); setGrammarError(''); setGrammarResult(null)
    try { setGrammarResult(await fixGrammar(grammarInput.trim())) }
    catch (e) { setGrammarError(e.message) }
    finally { setGrammarLoading(false) }
  }

  const handleGetVocab = async () => {
    if (!vocabInput.trim()) return
    setVocabLoading(true); setVocabError(''); setVocabResult(null)
    try { setVocabResult(await getVocab(vocabInput.trim())) }
    catch (e) { setVocabError(e.message) }
    finally { setVocabLoading(false) }
  }

  const handleGrammarMic = async () => {
    if (!hasRecognition) return
    if (grammarMicOn) { grammarRecRef.current?.stop(); setGrammarMicOn(false); return }
    if (micPermission !== 'granted') { const ok = await requestMicPermission(); if (!ok) return }
    setGrammarInterim(''); setGrammarMicOn(true)
    const rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)()
    rec.lang = 'en-US'; rec.continuous = false; rec.interimResults = true
    rec.onstart = () => setGrammarMicOn(true)
    rec.onend   = () => { setGrammarMicOn(false); setGrammarInterim('') }
    rec.onresult = (e) => {
      let final = '', interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript
        else interim += e.results[i][0].transcript
      }
      setGrammarInterim(interim)
      if (final) { setGrammarInput(prev => (prev ? prev + ' ' : '') + final.trim()); setGrammarInterim('') }
    }
    rec.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') setGrammarMicOn(false) }
    grammarRecRef.current = rec
    try { rec.start() } catch {}
  }

  const startPractice = async () => {
    if (!hasRecognition) return
    if (micPermission !== 'granted') { const ok = await requestMicPermission(); if (!ok) return }
    const target = useCustom ? customSentence : PRACTICE_SENTENCES[sentenceIdx]
    if (!target.trim()) return
    setPracticeResult(null); setPracticeInterim('')
    const rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)()
    rec.lang = 'en-US'; rec.continuous = false; rec.interimResults = true
    rec.onstart = () => setPracticeListening(true)
    rec.onend   = () => { setPracticeListening(false); setPracticeInterim('') }
    rec.onresult = (e) => {
      let final = '', interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript
        else interim += e.results[i][0].transcript
      }
      if (interim) setPracticeInterim(interim)
      if (final) { setPracticeInterim(''); setPracticeResult(comparePronunciation(target, final)) }
    }
    rec.onerror = (e) => { if (e.error !== 'aborted' && e.error !== 'no-speech') { setPracticeListening(false); setPracticeInterim('') } }
    practiceRecRef.current = rec
    try { rec.start() } catch {}
  }

  const completeTask = (taskId) => {
    const today = new Date().toDateString()
    const next = { ...completedTasks, [taskId]: true }
    setCompletedTasks(next)
    localStorage.setItem('bhasha-completed', JSON.stringify(next))
    // Update streak
    if (streak.last !== today) {
      const yesterday = new Date(Date.now() - 86400000).toDateString()
      const newDays = streak.last === yesterday ? streak.days + 1 : 1
      const newStreak = { days: newDays, last: today }
      setStreak(newStreak)
      localStorage.setItem('bhasha-streak', JSON.stringify(newStreak))
    }
  }

  const doTask = (task) => {
    completeTask(task.id)
    setLearnTab(task.type === 'speak' ? 'speak' : task.type === 'grammar' ? 'grammar' : 'vocab')
    if (task.type === 'speak') {
      setUseCustom(true); setCustomSentence(task.prompt); setPracticeResult(null)
    } else if (task.type === 'grammar') {
      setGrammarInput(task.prompt); setGrammarResult(null)
    } else {
      setVocabInput(task.prompt); setVocabResult(null)
    }
  }

  // ── Recognition build ────────────────────────────────────
  const buildRec = useCallback((continuous) => {
    const rec = new SpeechRecognition()
    rec.lang = micLang; rec.continuous = continuous
    rec.interimResults = true; rec.maxAlternatives = 1
    return rec
  }, [micLang])

  // ── Start (tap/hold) ─────────────────────────────────────
  const startListening = useCallback(async () => {
    if (!hasRecognition) { setError('Speech recognition requires Chrome or Edge browser.'); return }
    if (micPermission !== 'granted') {
      const ok = await requestMicPermission()
      if (!ok) { setError('Microphone blocked. Tap the 🔒 lock icon in address bar → allow Microphone.'); return }
    }
    setError(''); setInputText(''); setTranslation(''); setRefinedText(''); setInterimText('')
    const rec = buildRec(false)
    rec.onstart  = () => setIsListening(true)
    rec.onend    = () => { setIsListening(false); setInterimText('') }
    rec.onresult = (e) => {
      let final = '', interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript
        else interim += e.results[i][0].transcript
      }
      if (final) { setInputText(prev => (prev + ' ' + final).trim()); setInterimText('') }
      else setInterimText(interim)
    }
    rec.onerror = (e) => {
      // 'aborted' = normal when rec.stop() is called; 'no-speech' = silence timeout — both are harmless
      if (e.error === 'aborted' || e.error === 'no-speech') return
      setIsListening(false)
      if (e.error === 'not-allowed') setError('Microphone permission denied. Allow mic in browser settings.')
      else setError(`Mic error: ${e.error}`)
    }
    recognitionRef.current = rec; rec.start()
  }, [micLang, hasRecognition, buildRec])

  const stopListening = useCallback(() => { recognitionRef.current?.stop(); setIsListening(false) }, [])

  // ── Start LIVE — uses continuous:false + auto-restart (most reliable) ──
  const startLive = useCallback(async () => {
    if (!hasRecognition) { setError('Speech recognition requires Chrome or Edge browser.'); return }
    if (micPermission !== 'granted') {
      const ok = await requestMicPermission()
      if (!ok) { setError('Microphone blocked. Tap the 🔒 lock icon → allow Microphone.'); return }
    }
    setError(''); setLiveSegments([]); setLiveInterim('')
    liveActiveRef.current = true; liveBufferRef.current = ''

    const launch = () => {
      if (!liveActiveRef.current) return
      const rec = new (window.SpeechRecognition || window.webkitSpeechRecognition)()
      rec.lang = micLang
      rec.continuous = false      // false = more reliable; onend auto-restarts
      rec.interimResults = true
      rec.maxAlternatives = 1

      rec.onstart = () => setIsListening(true)
      rec.onend = () => {
        setLiveInterim('')
        // Auto-restart if still in live mode (browser ended session)
        if (liveActiveRef.current) {
          setTimeout(launch, 200)
        } else {
          setIsListening(false)
        }
      }
      rec.onresult = (e) => {
        let final = '', interim = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) final += e.results[i][0].transcript + ' '
          else interim += e.results[i][0].transcript
        }
        setLiveInterim(interim)
        if (final.trim()) {
          liveBufferRef.current += final
          // Debounce: translate after 800ms silence (faster response)
          if (liveBufferTimer.current) clearTimeout(liveBufferTimer.current)
          liveBufferTimer.current = setTimeout(() => {
            const chunk = liveBufferRef.current.trim()
            if (!chunk) return
            liveBufferRef.current = ''
            setLiveInterim('')
            const id = Date.now()
            setLiveSegments(prev => [...prev, { id, original: chunk, translated: '', done: false }])
            translateLiveSegment(id, chunk)
          }, 800)
        }
      }
      rec.onerror = (e) => {
        if (e.error === 'not-allowed') {
          liveActiveRef.current = false; setIsListening(false)
          setError('Microphone permission denied. Click the 🔒 icon in address bar and allow microphone.')
        }
        // no-speech / aborted / network → onend will auto-restart
      }
      recognitionRef.current = rec
      try { rec.start() } catch (err) { if (liveActiveRef.current) setTimeout(launch, 500) }
    }
    launch()
  }, [hasRecognition, micLang, translateLiveSegment])

  const stopLive = useCallback(() => {
    liveActiveRef.current = false
    if (liveBufferTimer.current) clearTimeout(liveBufferTimer.current)
    const chunk = liveBufferRef.current.trim()
    if (chunk) {
      liveBufferRef.current = ''
      const id = Date.now()
      setLiveSegments(prev => [...prev, { id, original: chunk, translated: '', done: false }])
      translateLiveSegment(id, chunk)
    }
    recognitionRef.current?.stop()
    setIsListening(false)
  }, [translateLiveSegment])

  const handleMicClick = () => {
    if (micMode === 'live') { isListening ? stopLive() : startLive(); return }
    if (micMode === 'tap')  { isListening ? stopListening() : startListening() }
  }
  const handlePointerDown = (e) => { if (micMode !== 'hold') return; e.preventDefault(); startListening() }
  const handlePointerUp   = (e) => { if (micMode !== 'hold') return; e.preventDefault(); stopListening() }

  const handleSpeak = (text, langCode) => {
    window.speechSynthesis.cancel(); setIsSpeaking(true)
    const u = new SpeechSynthesisUtterance(text); u.lang = langCode; u.rate = 0.88
    u.onend = () => setIsSpeaking(false); window.speechSynthesis.speak(u)
  }

  const handleCopy = async (text, cb) => { await navigator.clipboard.writeText(text); cb(true); setTimeout(() => cb(false), 2000) }

  const handleClear = () => {
    stopListening(); stopLive()
    setInputText(''); setTranslation(''); setRefinedText('')
    setInterimText(''); setError(''); setLiveSegments([]); setLiveInterim('')
  }

  const toggleDirection = () => { setReverseMode(v => !v); handleClear() }

  const loadHistory = (entry) => {
    setInputText(entry.original); setTranslation(entry.translated)
    const found = LANGUAGES.find(l => l.name === (entry.mode === 'reverse' ? entry.to : entry.from))
    if (found) setLang(found); setReverseMode(entry.mode === 'reverse'); setShowHistory(false)
  }

  useEffect(() => () => {
    recognitionRef.current?.stop(); practiceRecRef.current?.stop(); grammarRecRef.current?.stop()
    window.speechSynthesis.cancel()
    liveActiveRef.current = false; if (liveBufferTimer.current) clearTimeout(liveBufferTimer.current)
  }, [])

  // Check mic permission status on load
  useEffect(() => {
    navigator.permissions?.query({ name: 'microphone' }).then(p => {
      setMicPermission(p.state === 'granted' ? 'granted' : p.state === 'denied' ? 'denied' : 'unknown')
      p.onchange = () => setMicPermission(p.state === 'granted' ? 'granted' : p.state === 'denied' ? 'denied' : 'unknown')
    }).catch(() => {}) // not all browsers support permissions API
  }, [])

  useEffect(() => {
    const h = (e) => { e.preventDefault(); setInstallPrompt(e) }
    window.addEventListener('beforeinstallprompt', h)
    window.addEventListener('appinstalled', () => { setInstalled(true); setInstallPrompt(null) })
    return () => window.removeEventListener('beforeinstallprompt', h)
  }, [])

  const [showInstallGuide, setShowInstallGuide] = useState(false)

  const handleInstall = async () => {
    if (installPrompt) {
      installPrompt.prompt()
      const { outcome } = await installPrompt.userChoice
      if (outcome === 'accepted') setInstalled(true)
      setInstallPrompt(null)
    } else {
      setShowInstallGuide(v => !v)
    }
  }

  useEffect(() => {
    if (micMode === 'live') return
    if (inputText && !isListening) {
      const t = setTimeout(() => handleTranslate(inputText), 600); return () => clearTimeout(t)
    }
  }, [inputText, isListening, handleTranslate, micMode])

  const micHint = () => {
    if (micMode === 'hold') return isListening ? 'Listening… release to translate' : `Hold to speak in ${micLabel}`
    if (micMode === 'live') return isListening ? 'Live — tap to stop' : 'Tap to start live translation'
    return isListening ? `Listening in ${micLabel}… tap to stop` : `Tap mic to speak in ${micLabel}`
  }

  return (
    <div className="app-bg">
      {/* Header */}
      <motion.header className="app-header"
        initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.5 }}>
        <div className="header-inner">
          <div className="logo-group">
            <div className="logo-icon"><Languages size={22} color="#fff" /></div>
            <div><h1 className="app-title">Bhasha</h1><p className="app-sub">Indian Language Translator</p></div>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {installed
              ? <span className="installed-badge">Installed!</span>
              : <motion.button className="install-btn" onClick={handleInstall}
                  initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} whileTap={{ scale: 0.95 }}>
                  ⬇ Install
                </motion.button>
            }
            <button className="history-btn" onClick={() => setShowHistory(v => !v)}><History size={20} /></button>
          </div>
        </div>
        <div className="flag-bar">
          <div className="flag-saffron" /><div className="flag-white" /><div className="flag-green" />
        </div>
      </motion.header>

      {/* Mic Permission Banner */}
      {hasRecognition && micPermission !== 'granted' && (
        <motion.div className={`mic-perm-banner ${micPermission === 'denied' ? 'denied' : ''}`}
          initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          {micPermission === 'denied'
            ? <><MicOff size={16} /> <span>Mic blocked — tap 🔒 in address bar → Site settings → Allow Microphone, then refresh</span></>
            : <><Mic size={16} /> <span>Tap below to allow microphone — required for voice features</span>
                <button className="perm-allow-btn" onClick={requestMicPermission}>Allow Mic</button>
              </>
          }
        </motion.div>
      )}

      {/* Tab Navigation */}
      <div className="tab-nav">
        <button className={`tab-btn ${activeTab === 'translate' ? 'active' : ''}`}
          onClick={() => setActiveTab('translate')}>
          <Languages size={15} /> Translate
        </button>
        <button className={`tab-btn ${activeTab === 'reply' ? 'active' : ''}`}
          onClick={() => setActiveTab('reply')}>
          <MessageSquare size={15} /> Smart Reply
        </button>
        <button className={`tab-btn ${activeTab === 'learn' ? 'active' : ''}`}
          onClick={() => setActiveTab('learn')}>
          <BookOpen size={15} /> Learn English
        </button>
      </div>

      <main className="main-content">

        {/* ════════════════ TRANSLATE TAB ════════════════ */}
        {activeTab === 'translate' && (
          <>
            {/* Direction Toggle — big, prominent, impossible to miss */}
            <motion.div className="dir-toggle-wrap" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <p className="dir-label">Choose direction — tap to switch:</p>
              <div className="dir-toggle-row">
                <button
                  className={`dir-btn ${!reverseMode ? 'active' : ''}`}
                  onClick={() => reverseMode && toggleDirection()}>
                  <span className="dir-flag">🇮🇳</span>
                  <div className="dir-content">
                    <span className="dir-native">{lang.native}</span>
                    <span className="dir-arrow">→ English 🇬🇧</span>
                  </div>
                  {!reverseMode && <span className="dir-active-dot" />}
                </button>
                <button
                  className={`dir-btn dir-btn-en ${reverseMode ? 'active' : ''}`}
                  onClick={() => !reverseMode && toggleDirection()}>
                  <span className="dir-flag">🇬🇧</span>
                  <div className="dir-content">
                    <span className="dir-native">English</span>
                    <span className="dir-arrow">→ {lang.native} 🇮🇳</span>
                  </div>
                  {reverseMode && <span className="dir-active-dot dir-active-dot-en" />}
                </button>
              </div>
              <button className="lang-select-row" onClick={() => setShowLangPicker(v => !v)}>
                <Globe size={14} color="#94a3b8" />
                <span className="lang-select-label">Language: <strong>{lang.name}</strong> ({lang.native})</span>
                <ChevronDown size={14} color="#94a3b8" className={`lang-chevron ${showLangPicker ? 'open' : ''}`} />
              </button>
            </motion.div>

            {/* Language Picker */}
            <AnimatePresence>
              {showLangPicker && (
                <motion.div className="lang-dropdown"
                  initial={{ opacity: 0, y: -10, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10, scale: 0.97 }} transition={{ duration: 0.15 }}>
                  {LANGUAGES.map(l => (
                    <button key={l.code} className={`lang-option ${l.code === lang.code ? 'active' : ''}`}
                      onClick={() => { setLang(l); setShowLangPicker(false) }}>
                      <span className="opt-native">{l.native}</span>
                      <span className="opt-name">{l.name}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Mic Mode Selector */}
            <div className="mic-mode-row">
              {MIC_MODES.map(m => (
                <button key={m.id}
                  className={`mic-mode-btn ${micMode === m.id ? 'active' : ''} ${m.id === 'live' ? 'live-mode' : ''}`}
                  onClick={() => { handleClear(); setMicMode(m.id) }} title={m.tip}>
                  <m.icon size={13} /> {m.label}
                  {m.id === 'live' && <span className="live-dot" />}
                </button>
              ))}
              <span className="mic-mode-tip">{MIC_MODES.find(m => m.id === micMode)?.tip}</span>
            </div>

            {/* LIVE UI */}
            {micMode === 'live' ? (
              <motion.div className="card live-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
                <div className="card-label">
                  <Radio size={14} color="#f43f5e" /><span>Live Translation</span>
                  <span style={{fontSize:'0.68rem',background:reverseMode?'rgba(255,153,51,0.15)':'rgba(6,182,212,0.15)',color:reverseMode?'#fbbf24':'#67e8f9',padding:'0.1rem 0.4rem',borderRadius:4,fontWeight:700}}>
                    {reverseMode ? `EN → ${lang.native}` : `${lang.native} → EN`}
                  </span>
                  {isListening && <span className="live-badge">● LIVE</span>}
                  {liveSegments.length > 0 && <button className="clear-btn" onClick={handleClear}><X size={14} /> Clear</button>}
                </div>
                <div className="live-feed">
                  {liveSegments.length === 0 && !isListening && (
                    <p className="live-empty">
                      {reverseMode ? `🎙 Speak English → get ${lang.name}` : `🎙 Speak ${lang.name} → get English`}<br />
                      <span style={{fontSize:'0.72rem',color:'#475569'}}>
                        Tap mic to start. Buffers full sentences — translates after natural pause.
                      </span>
                    </p>
                  )}
                  {liveSegments.map(seg => (
                    <motion.div key={seg.id} className="live-segment"
                      initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }}>
                      <p className="live-original">{seg.original}</p>
                      {seg.done
                        ? <>
                            <p className="live-translated">{seg.translated}</p>
                            <button className="action-btn speak-btn" style={{padding:'0.3rem 0.6rem',fontSize:'0.72rem',marginTop:'0.35rem'}}
                              onClick={() => handleSpeak(seg.translated, outputLangCode)}>
                              <Volume2 size={13} /> Speak
                            </button>
                          </>
                        : <div className="translating-dots" style={{padding:'0.25rem 0'}}>
                            {[0,1,2].map(j => <motion.span key={j} className="dot" style={{width:6,height:6}}
                              animate={{ y: [0,-5,0] }} transition={{ duration: 0.5, delay: j*0.12, repeat: Infinity }} />)}
                          </div>
                      }
                    </motion.div>
                  ))}
                  {liveInterim && <p className="live-interim">{liveInterim}…</p>}
                </div>
                <div className="mic-row">
                  <motion.button className={`mic-btn ${isListening ? 'listening' : ''} ${reverseMode ? 'reverse-mic' : ''}`}
                    onClick={handleMicClick} whileTap={{ scale: 0.92 }}>
                    <AnimatePresence mode="wait">
                      {isListening
                        ? <motion.div key="off" initial={{scale:0}} animate={{scale:1}} exit={{scale:0}}><MicOff size={28} /></motion.div>
                        : <motion.div key="on"  initial={{scale:0}} animate={{scale:1}} exit={{scale:0}}><Mic size={28} /></motion.div>}
                    </AnimatePresence>
                    {isListening && <span className="mic-pulse" />}
                  </motion.button>
                  <p className="mic-hint">{micHint()}</p>
                </div>
              </motion.div>
            ) : (
              /* TAP / HOLD UI */
              <motion.div className="card input-card" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                <div className="card-label">
                  <span>{reverseMode ? '🌐 English' : `${lang.native} (${lang.name})`}</span>
                  {inputText && <button className="clear-btn" onClick={handleClear}><X size={14} /> Clear</button>}
                </div>
                <textarea className="text-area"
                  value={inputText + (interimText ? ' ' + interimText : '')}
                  onChange={e => { setInputText(e.target.value); setTranslation(''); setRefinedText('') }}
                  placeholder={`Type or speak in ${micLabel}…`} rows={4}
                  dir={!reverseMode && lang.code === 'ur-IN' ? 'rtl' : 'ltr'} />
                <div className="mic-row">
                  <motion.button
                    className={`mic-btn ${isListening ? 'listening' : ''} ${reverseMode ? 'reverse-mic' : ''} ${micMode === 'hold' ? 'hold-mic' : ''}`}
                    onClick={micMode === 'tap' ? handleMicClick : undefined}
                    onPointerDown={handlePointerDown} onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp} onPointerCancel={handlePointerUp}
                    style={{ touchAction: 'none', userSelect: 'none' }} whileTap={{ scale: 0.92 }}>
                    <AnimatePresence mode="wait">
                      {isListening
                        ? <motion.div key="off" initial={{scale:0}} animate={{scale:1}} exit={{scale:0}}><MicOff size={28} /></motion.div>
                        : <motion.div key="on"  initial={{scale:0}} animate={{scale:1}} exit={{scale:0}}><Mic size={28} /></motion.div>}
                    </AnimatePresence>
                    {isListening && <span className="mic-pulse" />}
                  </motion.button>
                  <p className="mic-hint">{micHint()}</p>
                </div>
                {!isListening && inputText && (
                  <motion.button className="translate-btn" onClick={() => handleTranslate(inputText)}
                    disabled={isTranslating} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} whileTap={{ scale: 0.97 }}>
                    {isTranslating ? <><span className="spinner" /> Translating…</> : <><ArrowRight size={18} /> Translate to {reverseMode ? lang.name : 'English'}</>}
                  </motion.button>
                )}
              </motion.div>
            )}

            {/* Error */}
            <AnimatePresence>
              {error && (
                <motion.div className="error-box" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Output */}
            {micMode !== 'live' && (
              <AnimatePresence>
                {(translation || isTranslating) && (
                  <motion.div className={`card output-card ${reverseMode ? 'output-reverse' : ''}`}
                    initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}>
                    <div className="card-label">
                      {reverseMode ? <span className="lang-native" style={{fontSize:'1rem'}}>{lang.native}</span> : <Globe size={14} color="#06b6d4" />}
                      <span>{outputLabel}</span>
                    </div>
                    {isTranslating ? (
                      <div className="translating-dots">
                        {[0,1,2].map(i => <motion.span key={i} className="dot" animate={{ y:[0,-8,0] }} transition={{ duration:0.6, delay:i*0.15, repeat:Infinity }} />)}
                      </div>
                    ) : (
                      <>
                        <p className="translation-text" dir={isOutputRTL ? 'rtl' : 'ltr'}>{translation}</p>
                        <div className="output-actions">
                          <button className={`action-btn speak-btn ${isSpeaking ? 'active' : ''}`}
                            onClick={() => handleSpeak(translation, outputLangCode)} disabled={isSpeaking}>
                            <Volume2 size={16} />{isSpeaking ? 'Speaking…' : 'Speak'}
                          </button>
                          <button className={`action-btn copy-btn ${copied ? 'active' : ''}`}
                            onClick={() => handleCopy(translation, setCopied)}>
                            {copied ? <><CheckCheck size={16} /> Copied!</> : <><Copy size={16} /> Copy</>}
                          </button>
                          {!reverseMode && (
                            <button className={`action-btn refine-btn ${isRefining ? 'active' : ''}`}
                              onClick={handleRefine} disabled={isRefining || !!refinedText}>
                              <Sparkles size={16} />{isRefining ? 'Refining…' : refinedText ? 'Refined ✓' : 'Refine'}
                            </button>
                          )}
                          <button className="action-btn clear-action-btn" onClick={handleClear}>
                            <Trash2 size={16} /> Clear
                          </button>
                        </div>
                        <AnimatePresence>
                          {(refinedText || isRefining) && (
                            <motion.div className="refined-box" initial={{ opacity:0, y:8 }} animate={{ opacity:1, y:0 }} exit={{ opacity:0 }}>
                              <div className="refined-label"><Sparkles size={12} color="#a78bfa" /><span>Refined English</span></div>
                              {isRefining ? (
                                <div className="translating-dots" style={{padding:'0.5rem 0'}}>
                                  {[0,1,2].map(i => <motion.span key={i} className="dot" style={{background:'#a78bfa'}}
                                    animate={{ y:[0,-6,0] }} transition={{ duration:0.5, delay:i*0.12, repeat:Infinity }} />)}
                                </div>
                              ) : (
                                <>
                                  <p className="refined-text">{refinedText}</p>
                                  <div className="output-actions" style={{marginTop:'0.5rem'}}>
                                    <button className={`action-btn speak-btn ${isSpeaking ? 'active' : ''}`}
                                      onClick={() => handleSpeak(refinedText, 'en-US')} disabled={isSpeaking}>
                                      <Volume2 size={15} /> Speak
                                    </button>
                                    <button className={`action-btn copy-btn ${copiedRefined ? 'active' : ''}`}
                                      onClick={() => handleCopy(refinedText, setCopiedRefined)}>
                                      {copiedRefined ? <><CheckCheck size={15} /> Copied!</> : <><Copy size={15} /> Copy</>}
                                    </button>
                                  </div>
                                </>
                              )}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            )}

            {!hasRecognition && (
              <motion.div className="warn-box" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }}>
                Voice input requires Chrome on Android. Text input still works.
              </motion.div>
            )}
          </>
        )}

        {/* ════════════════ SMART REPLY TAB ════════════════ */}
        {activeTab === 'reply' && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <p className="reply-intro">
              Paste any message from LinkedIn, WhatsApp, email or meeting — get 3 AI-written professional replies instantly.
            </p>

            {/* Style Selector */}
            <div className="reply-style-row">
              {REPLY_STYLES.map(s => (
                <button key={s.id} className={`reply-style-btn ${replyStyle === s.id ? 'active' : ''}`}
                  style={replyStyle === s.id ? { borderColor: s.color, color: s.color, background: s.color + '18' } : {}}
                  onClick={() => { setReplyStyle(s.id); setReplies([]); setTranslatedReplies({}) }}>
                  <s.icon size={13} /> {s.label}
                </button>
              ))}
            </div>

            {/* Message Input */}
            <div className="card" style={{ marginTop: '0.5rem' }}>
              <div className="card-label">
                <MessageSquare size={14} color="#3b82f6" />
                <span>Paste message / question received</span>
                {replyInput && <button className="clear-btn" onClick={() => { setReplyInput(''); setReplyDraft(''); setReplies([]); setTranslatedReplies({}) }}><X size={14} /> Clear</button>}
              </div>
              <textarea className="text-area" value={replyInput}
                onChange={e => { setReplyInput(e.target.value); setReplies([]) }}
                placeholder={`e.g. "Can you tell me about your recruitment experience?" or "What are your strengths?"…`}
                rows={3} />

              {/* Draft input */}
              <div className="card-label" style={{marginTop:'0.25rem'}}>
                <Sparkles size={13} color="#a78bfa" />
                <span>Your draft / rough idea <span style={{color:'#475569',fontWeight:400}}>(optional)</span></span>
              </div>
              <textarea className="text-area" value={replyDraft}
                onChange={e => { setReplyDraft(e.target.value); setReplies([]) }}
                placeholder={`e.g. "I have 5 years experience, worked with top firms…" — AI will refine this into polished replies`}
                rows={3} />

              <motion.button className="translate-btn" onClick={handleGenerateReplies}
                disabled={isGenerating || !replyInput.trim()}
                whileTap={{ scale: 0.97 }}>
                {isGenerating
                  ? <><span className="spinner" /> {replyDraft.trim() ? 'Refining your draft…' : 'Generating replies…'}</>
                  : <><Sparkles size={16} /> {replyDraft.trim() ? 'Refine My Draft' : 'Generate 3 Replies'}</>}
              </motion.button>
            </div>

            {replyError && <div className="error-box" style={{marginTop:'0.5rem'}}>{replyError}</div>}

            {/* Reply Cards */}
            <AnimatePresence>
              {replies.length > 0 && (
                <motion.div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}
                  initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <p className="card-label" style={{paddingLeft:'0.25rem'}}>
                    <Sparkles size={13} color="#a78bfa" />
                    <span style={{color:'#a78bfa'}}>3 {REPLY_STYLES.find(s=>s.id===replyStyle)?.label} Replies</span>
                  </p>
                  {replies.map((reply, idx) => (
                    <motion.div key={idx} className="reply-card"
                      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.1 }}>
                      <div className="reply-num">Reply {idx + 1}</div>
                      <p className="reply-text">{reply}</p>

                      {/* Translated reply */}
                      {translatedReplies[idx] && (
                        <div className="reply-translated">
                          <span className="lang-native" style={{fontSize:'0.85rem'}}>{lang.native}</span>
                          <p style={{margin:'0.25rem 0 0', fontSize:'0.9rem', color:'#e2e8f0', lineHeight:1.6}}>{translatedReplies[idx]}</p>
                        </div>
                      )}

                      <div className="output-actions" style={{marginTop:'0.6rem', flexWrap:'wrap'}}>
                        <button className={`action-btn copy-btn ${copiedReply === idx ? 'active' : ''}`}
                          onClick={() => handleCopy(reply, (v) => { if (v) setCopiedReply(idx); else setCopiedReply(null) })}>
                          {copiedReply === idx ? <><CheckCheck size={14} /> Copied!</> : <><Copy size={14} /> Copy</>}
                        </button>
                        <button className={`action-btn speak-btn ${isSpeaking ? 'active' : ''}`}
                          onClick={() => handleSpeak(reply, 'en-US')} disabled={isSpeaking}>
                          <Volume2 size={14} /> Speak
                        </button>
                        <button className="action-btn refine-btn"
                          onClick={() => handleTranslateReply(idx, reply)}
                          disabled={!!translatedReplies[idx] || translatingIdx === idx}>
                          {translatingIdx === idx
                            ? <><span className="spinner" style={{width:12,height:12}} /></>
                            : translatedReplies[idx]
                              ? <>{lang.native} ✓</>
                              : <><Globe size={14} /> In {lang.name}</>}
                        </button>
                        {translatedReplies[idx] && (
                          <button className={`action-btn speak-btn`}
                            onClick={() => handleSpeak(translatedReplies[idx], lang.code)}>
                            <Volume2 size={14} /> Speak {lang.name}
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}

                  <button className="translate-btn" style={{background:'rgba(167,139,250,0.15)',border:'1px solid rgba(167,139,250,0.3)',color:'#a78bfa'}}
                    onClick={handleGenerateReplies} disabled={isGenerating}>
                    <Sparkles size={15} /> Generate New Replies
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {/* ════════════════ LEARN ENGLISH TAB ════════════════ */}
        {activeTab === 'learn' && (
          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            <p className="reply-intro">
              Improve your English — fix grammar mistakes, practice pronunciation, and build vocabulary.
            </p>

            {/* Sub-tabs */}
            <div className="learn-tabs">
              {[
                { id: 'tasks',   label: '📅 Daily Tasks' },
                { id: 'grammar', label: '✏️ Fix English' },
                { id: 'speak',   label: '🎙 Pronunciation' },
                { id: 'vocab',   label: '📖 Vocabulary' },
              ].map(t => (
                <button key={t.id} className={`learn-tab ${learnTab === t.id ? 'active' : ''}`}
                  onClick={() => setLearnTab(t.id)}>{t.label}</button>
              ))}
            </div>

            {/* ── Daily Tasks ── */}
            {learnTab === 'tasks' && (
              <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="tasks-header">
                  <div>
                    <p className="tasks-title">Today's Practice</p>
                    <p className="tasks-date">{new Date().toDateString()}</p>
                  </div>
                  <div className="streak-badge">
                    🔥 {streak.days} day streak
                  </div>
                </div>
                <div className="tasks-progress">
                  <div className="tasks-progress-bar" style={{ width: `${(dailyTasks.filter(t => completedTasks[t.id]).length / 5) * 100}%` }} />
                  <span className="tasks-progress-label">{dailyTasks.filter(t => completedTasks[t.id]).length}/5 done</span>
                </div>
                {dailyTasks.map((task, idx) => {
                  const done = completedTasks[task.id]
                  const typeIcon = task.type === 'speak' ? '🎙' : task.type === 'grammar' ? '✏️' : '📖'
                  const typeColor = task.type === 'speak' ? '#06b6d4' : task.type === 'grammar' ? '#a78bfa' : '#3b82f6'
                  return (
                    <motion.div key={task.id} className={`task-card ${done ? 'done' : ''}`}
                      initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.07 }}>
                      <div className="task-top">
                        <span className="task-icon">{typeIcon}</span>
                        <div className="task-body">
                          <p className="task-instruction" style={{ color: typeColor }}>{task.instruction}</p>
                          <p className="task-prompt">"{task.prompt}"</p>
                        </div>
                        {done
                          ? <span className="task-done-badge">✓</span>
                          : <motion.button className="task-start-btn" style={{ borderColor: typeColor, color: typeColor }}
                              onClick={() => doTask(task)} whileTap={{ scale: 0.94 }}>
                              Start →
                            </motion.button>
                        }
                      </div>
                    </motion.div>
                  )
                })}
                {dailyTasks.filter(t => completedTasks[t.id]).length === 5 && (
                  <motion.div className="tasks-complete" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}>
                    🎉 All done! Amazing work today. Come back tomorrow for new tasks!
                  </motion.div>
                )}
              </div>
            )}

            {/* ── Fix My English ── */}
            {learnTab === 'grammar' && (
              <div className="card" style={{ marginTop: '0.75rem' }}>
                <div className="card-label">
                  <Sparkles size={14} color="#a78bfa" />
                  <span>Speak or type — AI corrects your English</span>
                  {(grammarInput || grammarResult) && <button className="clear-btn" onClick={() => { setGrammarInput(''); setGrammarResult(null); setGrammarInterim('') }}><X size={14} /> Clear</button>}
                </div>
                <div style={{ position: 'relative' }}>
                  <textarea className="text-area" value={grammarInput + (grammarInterim ? ' ' + grammarInterim : '')}
                    onChange={e => { setGrammarInput(e.target.value); setGrammarResult(null) }}
                    placeholder={'Speak into the mic or type rough English here…\ne.g. "Yesterday I am go to market and buyed some vegetable…"'}
                    rows={4} style={{ paddingRight: '3rem' }} />
                  <motion.button
                    className={`grammar-mic-btn ${grammarMicOn ? 'active' : ''}`}
                    onClick={handleGrammarMic} whileTap={{ scale: 0.9 }}
                    title="Speak in English — will be transcribed">
                    {grammarMicOn ? <MicOff size={18} /> : <Mic size={18} />}
                    {grammarMicOn && <span className="mic-pulse" style={{ inset: '-3px' }} />}
                  </motion.button>
                </div>
                {grammarMicOn && <p style={{ fontSize: '0.75rem', color: '#67e8f9', textAlign: 'center' }}>🎙 Listening in English… speak your sentence</p>}
                <motion.button className="translate-btn" onClick={handleFixGrammar}
                  disabled={grammarLoading || !grammarInput.trim()} whileTap={{ scale: 0.97 }}>
                  {grammarLoading ? <><span className="spinner" /> Fixing…</> : <><Sparkles size={16} /> Fix My English</>}
                </motion.button>
                {grammarError && <div className="error-box">{grammarError}</div>}
                {grammarResult && (
                  <motion.div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                    <div className="grammar-corrected">
                      <div className="grammar-corrected-label"><CheckCheck size={14} /> Corrected Version</div>
                      <p className="grammar-corrected-text">{grammarResult.corrected}</p>
                      <div className="output-actions" style={{ marginTop: '0.5rem' }}>
                        <button className="action-btn speak-btn" onClick={() => handleSpeak(grammarResult.corrected, 'en-US')}>
                          <Volume2 size={14} /> Speak
                        </button>
                        <button className="action-btn copy-btn" onClick={() => handleCopy(grammarResult.corrected, setCopied)}>
                          <Copy size={14} /> Copy
                        </button>
                      </div>
                    </div>
                    {grammarResult.tips && (
                      <div className="grammar-tips">
                        <div className="grammar-tips-label">💡 What was improved</div>
                        <div className="grammar-tips-text">
                          {grammarResult.tips.split('\n').filter(l => l.trim()).map((line, i) => (
                            <p key={i}>{line.startsWith('•') ? line : '• ' + line.replace(/^[-*]\s*/, '')}</p>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            )}

            {/* ── Pronunciation Check ── */}
            {learnTab === 'speak' && (
              <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div className="card">
                  <div className="card-label">
                    <Mic size={14} color="#06b6d4" />
                    <span>Practice sentence ({sentenceIdx + 1}/{PRACTICE_SENTENCES.length})</span>
                    <button className="clear-btn" onClick={() => { setSentenceIdx(i => (i + 1) % PRACTICE_SENTENCES.length); setPracticeResult(null) }}>
                      <RefreshCw size={13} /> Next
                    </button>
                  </div>
                  <p className="practice-sentence">
                    "{useCustom ? (customSentence || '…type below…') : PRACTICE_SENTENCES[sentenceIdx]}"
                  </p>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <button className="action-btn speak-btn"
                      onClick={() => handleSpeak(useCustom ? customSentence : PRACTICE_SENTENCES[sentenceIdx], 'en-US')}>
                      <Volume2 size={14} /> Hear Pronunciation
                    </button>
                    <button className={`action-btn ${useCustom ? 'copy-btn active' : ''}`}
                      onClick={() => { setUseCustom(v => !v); setPracticeResult(null) }}>
                      ✏️ {useCustom ? 'Use suggested' : 'Type own sentence'}
                    </button>
                  </div>
                  {useCustom && (
                    <textarea className="text-area" value={customSentence}
                      onChange={e => { setCustomSentence(e.target.value); setPracticeResult(null) }}
                      placeholder="Type the English sentence you want to practice speaking…"
                      rows={2} />
                  )}
                </div>

                <div className="card" style={{ alignItems: 'center' }}>
                  <p style={{ fontSize: '0.82rem', color: 'var(--muted)', textAlign: 'center' }}>
                    Read the sentence above out loud — tap mic, then speak
                  </p>
                  <motion.button
                    className={`mic-btn ${practiceListening ? 'listening' : ''}`}
                    onClick={practiceListening
                      ? () => { practiceRecRef.current?.stop(); setPracticeListening(false); setPracticeInterim('') }
                      : startPractice}
                    whileTap={{ scale: 0.92 }}>
                    <AnimatePresence mode="wait">
                      {practiceListening
                        ? <motion.div key="off" initial={{scale:0}} animate={{scale:1}} exit={{scale:0}}><MicOff size={28} /></motion.div>
                        : <motion.div key="on"  initial={{scale:0}} animate={{scale:1}} exit={{scale:0}}><Mic size={28} /></motion.div>}
                    </AnimatePresence>
                    {practiceListening && <span className="mic-pulse" />}
                  </motion.button>
                  {practiceListening
                    ? <div style={{ textAlign: 'center' }}>
                        <p style={{ fontSize: '0.75rem', color: '#f43f5e', fontWeight: 700 }}>● Listening… speak now</p>
                        {practiceInterim && <p style={{ fontSize: '0.88rem', color: '#67e8f9', marginTop: '0.25rem', fontStyle: 'italic' }}>"{practiceInterim}"</p>}
                      </div>
                    : <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>Tap mic → speak → see your score</p>
                  }
                </div>

                {practiceResult && (
                  <motion.div className="card" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.72rem', color: 'var(--muted)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em' }}>Pronunciation Score</span>
                      <span className={`score-badge ${practiceResult.score >= 80 ? 'score-great' : practiceResult.score >= 50 ? 'score-ok' : 'score-low'}`}>
                        {practiceResult.score}%
                      </span>
                    </div>
                    <div className="practice-words">
                      {practiceResult.words.map((w, i) => (
                        <span key={i} className={`pw ${w.correct ? 'pw-ok' : 'pw-bad'}`}>{w.word}</span>
                      ))}
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                      You said: <em style={{ color: 'var(--text)' }}>"{practiceResult.spoken}"</em>
                    </p>
                    <p style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>
                      {practiceResult.score === 100 ? '🎉 Perfect pronunciation!'
                        : practiceResult.score >= 80 ? '👍 Very good! Practice the red words.'
                        : practiceResult.score >= 50 ? '💪 Good effort! Focus on the underlined words.'
                        : '🔁 Try again — speak slowly, one word at a time.'}
                    </p>
                  </motion.div>
                )}
              </div>
            )}

            {/* ── Vocabulary Builder ── */}
            {learnTab === 'vocab' && (
              <div className="card" style={{ marginTop: '0.75rem' }}>
                <div className="card-label">
                  <Globe size={14} color="#3b82f6" />
                  <span>Enter any English word or phrase</span>
                  {vocabResult && <button className="clear-btn" onClick={() => { setVocabInput(''); setVocabResult(null) }}><X size={14} /> Clear</button>}
                </div>
                <input className="text-area" style={{ padding: '0.75rem 1rem' }} value={vocabInput}
                  onChange={e => { setVocabInput(e.target.value); setVocabResult(null) }}
                  onKeyDown={e => e.key === 'Enter' && handleGetVocab()}
                  placeholder={'e.g. perseverance, look forward to, in a nutshell, ambitious…'} />
                <motion.button className="translate-btn" onClick={handleGetVocab}
                  disabled={vocabLoading || !vocabInput.trim()} whileTap={{ scale: 0.97 }}>
                  {vocabLoading ? <><span className="spinner" /> Looking up…</> : <><BookOpen size={16} /> Explain This Word</>}
                </motion.button>
                {vocabError && <div className="error-box">{vocabError}</div>}
                {vocabResult && (
                  <motion.div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}
                    initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text)' }}>{vocabInput}</span>
                      {vocabResult.level && (
                        <span className={`level-badge level-${vocabResult.level.toLowerCase()}`}>{vocabResult.level}</span>
                      )}
                      <button className="action-btn speak-btn" style={{ marginLeft: 'auto' }}
                        onClick={() => handleSpeak(vocabInput, 'en-US')}>
                        <Volume2 size={13} /> Pronounce
                      </button>
                    </div>
                    {vocabResult.telugu && (
                      <div className="vocab-row vocab-tel">
                        <span className="vocab-key">తెలుగు</span>
                        <span className="vocab-val">{vocabResult.telugu}</span>
                      </div>
                    )}
                    {vocabResult.meaning && (
                      <div className="vocab-row">
                        <span className="vocab-key">Meaning</span>
                        <span className="vocab-val">{vocabResult.meaning}</span>
                      </div>
                    )}
                    {vocabResult.example1 && (
                      <div className="vocab-row">
                        <span className="vocab-key">Examples</span>
                        <div>
                          <p className="vocab-example">"{vocabResult.example1}"</p>
                          {vocabResult.example2 && <p className="vocab-example" style={{ marginTop: '0.3rem' }}>"{vocabResult.example2}"</p>}
                        </div>
                      </div>
                    )}
                    {vocabResult.synonyms && (
                      <div className="vocab-row">
                        <span className="vocab-key">Similar</span>
                        <span className="vocab-val" style={{ color: '#a78bfa' }}>{vocabResult.synonyms}</span>
                      </div>
                    )}
                  </motion.div>
                )}
              </div>
            )}
          </motion.div>
        )}
      </main>

      {/* Install Guide */}
      <AnimatePresence>
        {showInstallGuide && (
          <>
            <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowInstallGuide(false)} />
            <motion.div className="install-guide"
              initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 28, stiffness: 220 }}>
              <div className="history-header">
                <h2>Install Bhasha App</h2>
                <button onClick={() => setShowInstallGuide(false)}><X size={20} /></button>
              </div>
              <div style={{padding:'1rem',display:'flex',flexDirection:'column',gap:'1rem'}}>
                <div className="install-step">
                  <span className="step-badge">Android</span>
                  <p>Open in <strong>Chrome</strong> → tap <strong>⋮ menu</strong> → <strong>"Add to Home screen"</strong> → Install</p>
                </div>
                <div className="install-step">
                  <span className="step-badge" style={{background:'rgba(59,130,246,0.2)',color:'#60a5fa'}}>Windows</span>
                  <p>Open in <strong>Chrome or Edge</strong> → look for <strong>⊕ install icon</strong> in address bar → click Install</p>
                  <p style={{fontSize:'0.75rem',color:'#475569',marginTop:'0.35rem'}}>Or: Edge menu → Apps → Install this site as an app</p>
                </div>
                <div className="install-step">
                  <span className="step-badge" style={{background:'rgba(16,185,129,0.2)',color:'#34d399'}}>Tip</span>
                  <p>Once installed, the app opens without the browser bar — just like a native app.</p>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* History Panel */}
      <AnimatePresence>
        {showHistory && (
          <>
            <motion.div className="overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowHistory(false)} />
            <motion.div className="history-panel" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }}>
              <div className="history-header">
                <h2>History</h2><button onClick={() => setShowHistory(false)}><X size={20} /></button>
              </div>
              {history.length === 0 ? <p className="history-empty">No translations yet.</p> : (
                <div className="history-list">
                  {history.map(entry => (
                    <motion.button key={entry.id} className="history-item" onClick={() => loadHistory(entry)} whileTap={{ scale: 0.98 }}>
                      <div style={{display:'flex',gap:'0.35rem',alignItems:'center'}}>
                        <span className="h-badge">{entry.from}</span>
                        <ArrowRight size={10} color="#475569" />
                        <span className="h-badge" style={{background:'rgba(6,182,212,0.15)',color:'#06b6d4'}}>{entry.to || 'English'}</span>
                      </div>
                      <p className="h-original">{entry.original}</p>
                      <p className="h-translated">{entry.translated}</p>
                    </motion.button>
                  ))}
                  <button className="clear-history-btn" onClick={() => { setHistory([]); localStorage.removeItem('bhasha-history') }}>
                    <Trash2 size={14} /> Clear All History
                  </button>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
