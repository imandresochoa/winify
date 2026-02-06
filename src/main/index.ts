import { app, shell, BrowserWindow, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { exec, spawn } from 'child_process'
import fs from 'fs'

// Constants
const APP_SUPPORT_DIR = join(app.getPath('appData'), 'Winify')
const BOTTLES_DIR = join(APP_SUPPORT_DIR, 'Bottles')

// Ensure directories exist
if (!fs.existsSync(APP_SUPPORT_DIR)) fs.mkdirSync(APP_SUPPORT_DIR)
if (!fs.existsSync(BOTTLES_DIR)) fs.mkdirSync(BOTTLES_DIR)

// Wine Helper
const getWinePath = (): string => {
  // Common paths for Homebrew wine on Apple Silicon or Intel
  const paths = [
    '/opt/homebrew/bin/wine',
    '/usr/local/bin/wine',
    '/usr/bin/wine'
  ]
  for (const p of paths) {
    if (fs.existsSync(p)) return p
  }
  return 'wine' // Fallback to PATH
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 900,
    height: 670,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('com.winify.app')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // IPC Handlers
  ipcMain.handle('check-wine-version', async () => {
    return new Promise((resolve) => {
      exec(`${getWinePath()} --version`, (error, stdout) => {
        if (error) {
          console.error('Wine check failed:', error)
          resolve(null)
        } else {
          resolve(stdout.trim())
        }
      })
    })
  })

  ipcMain.handle('create-bottle', async (_, name: string) => {
    const bottlePath = join(BOTTLES_DIR, name)
    if (fs.existsSync(bottlePath)) return false // Already exists

    // Initialize bottle
    fs.mkdirSync(bottlePath)
    
    // We run wineboot to initialize the prefix
    // process.env.WINEPREFIX = bottlePath
    const winePath = getWinePath()
    
    return new Promise((resolve) => {
       const child = spawn(winePath, ['wineboot', '--init'], {
         env: { ...process.env, WINEPREFIX: bottlePath }
       })
       
       child.on('close', (code) => {
         resolve(code === 0)
       })
       
       child.on('error', (err) => {
          console.error("Failed to create bottle:", err)
          resolve(false)
       })
    })
  })

  ipcMain.handle('list-bottles', async () => {
    try {
      const files = fs.readdirSync(BOTTLES_DIR)
      return files.filter(file => {
        return fs.statSync(join(BOTTLES_DIR, file)).isDirectory()
      })
    } catch (e) {
      return []
    }
  })

  ipcMain.handle('run-program', async (_, exePath: string, bottleName: string) => {
     const bottlePath = join(BOTTLES_DIR, bottleName || 'Default')
     
     // Auto-create default bottle if it doesn't exist
     if (!fs.existsSync(bottlePath)) {
        fs.mkdirSync(bottlePath, { recursive: true })
     }
     
     const winePath = getWinePath()
     const workingDir = join(exePath, '..') // Run from the exe's directory

     console.log(`Running: ${exePath} in bottle: ${bottlePath}`)

     // Detached spawn so it continues running if the app closes (optional, but good for launchers)
     // Or we keep it attached to show status. Let's keep it simple.
     spawn(winePath, [exePath], {
       cwd: workingDir,
       env: { ...process.env, WINEPREFIX: bottlePath }
     })
  })
  
  ipcMain.handle('select-file', async () => {
    const result = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [{ name: 'Windows Executables', extensions: ['exe', 'msi', 'bat'] }]
    })
    
    if (result.canceled || result.filePaths.length === 0) return null
    return result.filePaths[0]
  })

  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})