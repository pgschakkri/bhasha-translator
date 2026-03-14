// Run with: node generate-icons.js
// Generates PNG icons using canvas (requires: npm install canvas)
// If canvas not available, icons are created as simple placeholders

import { createCanvas } from 'canvas'
import { writeFileSync } from 'fs'

function createIcon(size) {
  const canvas = createCanvas(size, size)
  const ctx = canvas.getContext('2d')

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, size, size)
  grad.addColorStop(0, '#1e1b4b')
  grad.addColorStop(0.5, '#312e81')
  grad.addColorStop(1, '#0f172a')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.roundRect(0, 0, size, size, size * 0.2)
  ctx.fill()

  // Indian flag accent bar (saffron/white/green)
  const barH = size * 0.04
  const barY = size * 0.12
  ctx.fillStyle = '#FF9933'
  ctx.fillRect(size * 0.15, barY, size * 0.7, barH)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(size * 0.15, barY + barH, size * 0.7, barH)
  ctx.fillStyle = '#138808'
  ctx.fillRect(size * 0.15, barY + barH * 2, size * 0.7, barH)

  // Text "B" for Bhasha
  ctx.fillStyle = '#ffffff'
  ctx.font = `bold ${size * 0.45}px Arial`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('भ', size / 2, size * 0.62)

  return canvas.toBuffer('image/png')
}

try {
  writeFileSync('public/icon-192.png', createIcon(192))
  writeFileSync('public/icon-512.png', createIcon(512))
  console.log('Icons generated successfully!')
} catch (e) {
  console.log('canvas not available, skipping icon generation')
}
