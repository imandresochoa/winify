import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  checkWineVersion: () => ipcRenderer.invoke('check-wine-version'),
  createBottle: (name: string) => ipcRenderer.invoke('create-bottle', name),
  listBottles: () => ipcRenderer.invoke('list-bottles'),
  runProgram: (exePath: string, bottleName: string) => ipcRenderer.invoke('run-program', exePath, bottleName),
  selectFile: () => ipcRenderer.invoke('select-file')
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}