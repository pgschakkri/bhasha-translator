# Bhasha — Indian Language Translator

Translate 12 Indian languages to English via voice or text.

## Run locally
```
npm run dev
```
Open http://localhost:5173 in Chrome on your PC.

## Install on Android
1. `npm run build`
2. Deploy to Netlify: `netlify deploy --prod --dir=dist`
3. Open the Netlify URL in Chrome on Android
4. Tap the **"Add to Home Screen"** banner → installed like an app!

## Supported languages
Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia, Urdu, Assamese

## Features
- Tap mic → speak in your language → auto-translates to English
- Hear the English translation spoken aloud
- Type text manually if preferred
- Translation history saved locally
- Works offline after first load (PWA)
- Free — uses MyMemory API (1000 translations/day)
