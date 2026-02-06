import { ElectronAPI } from '@electron-toolkit/preload'

declare global {
  interface Window {
    electron: ElectronAPI
    api: {
      checkWineVersion: () => Promise<string | null>
      createBottle: (name: string) => Promise<boolean>
      listBottles: () => Promise<string[]>
      runProgram: (exePath: string, bottleName: string) => Promise<void>
      selectFile: () => Promise<string | null>
    }
  }
}