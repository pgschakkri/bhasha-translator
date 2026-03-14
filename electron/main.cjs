const { app, BrowserWindow, session, protocol, net } = require('electron')
const path = require('path')
const fs = require('fs')

// Must register BEFORE app.whenReady() — allows speech recognition on custom scheme
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'app',
    privileges: {
      secure: true,
      standard: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
])

const isDev = process.env.NODE_ENV === 'development'

function createWindow() {
  const win = new BrowserWindow({
    width: 440,
    height: 860,
    minWidth: 380,
    minHeight: 620,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
    title: 'Bhasha Translator',
    backgroundColor: '#0b0f1e',
    autoHideMenuBar: true,
  })

  // Grant microphone permission automatically
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    if (permission === 'media') callback(true)
    else callback(false)
  })

  session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
    return permission === 'media'
  })

  if (isDev) {
    win.loadURL('http://localhost:5173')
    win.webContents.openDevTools({ mode: 'detach' })
  } else {
    // Serve built files via custom app:// scheme (secure origin = speech API works)
    protocol.handle('app', (request) => {
      const url = new URL(request.url)
      const distPath = path.join(__dirname, '../dist')
      let filePath = path.join(distPath, url.pathname)

      // Fall back to index.html for SPA routing
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distPath, 'index.html')
      }

      return net.fetch('file://' + filePath)
    })

    win.loadURL('app://bhasha/index.html')
  }

  win.on('page-title-updated', (e) => e.preventDefault())
}

app.whenReady().then(createWindow)

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})
