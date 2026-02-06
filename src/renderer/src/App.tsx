import { useState, useEffect } from 'react'
import { cn } from './lib/utils'
import { Play, Plus, Settings, Box, AlertTriangle, Monitor, HardDrive, Trash2 } from 'lucide-react'

// Types
interface AppShortcut {
  id: string
  name: string
  exePath: string
  bottle: string
  createdAt: number
}

function App() {
  const [activeTab, setActiveTab] = useState('library')
  const [wineVersion, setWineVersion] = useState<string | null>(null)
  const [checkingWine, setCheckingWine] = useState(true)
  
  // App State
  const [apps, setApps] = useState<AppShortcut[]>([])
  const [bottles, setBottles] = useState<string[]>([])
  
  // Wizard State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [newAppPath, setNewAppPath] = useState('')
  const [newAppName, setNewAppName] = useState('')
  const [selectedBottle, setSelectedBottle] = useState('Default')
  const [newBottleName, setNewBottleName] = useState('')

  useEffect(() => {
    checkSystem()
    loadApps()
    loadBottles()
  }, [])

  const checkSystem = async () => {
    const version = await window.api.checkWineVersion()
    setWineVersion(version)
    setCheckingWine(false)
  }

  const loadApps = () => {
    const saved = localStorage.getItem('winify-apps')
    if (saved) setApps(JSON.parse(saved))
  }

  const loadBottles = async () => {
    const list = await window.api.listBottles()
    setBottles(list.length > 0 ? list : ['Default'])
  }

  const handleFileSelect = async () => {
    const path = await window.api.selectFile()
    if (path) {
      setNewAppPath(path)
      // Guess name from filename
      const filename = path.split('/').pop() || 'Untitled'
      setNewAppName(filename.replace('.exe', ''))
    }
  }

  const handleSaveApp = async () => {
    if (!newAppPath || !newAppName) return

    // If bottle doesn't exist in our list (it's new), create it
    if (selectedBottle === 'new' && newBottleName) {
       await window.api.createBottle(newBottleName)
       await loadBottles()
       // Continue with new bottle name
    }

    const bottleToUse = selectedBottle === 'new' ? newBottleName : selectedBottle

    const newApp: AppShortcut = {
      id: crypto.randomUUID(),
      name: newAppName,
      exePath: newAppPath,
      bottle: bottleToUse,
      createdAt: Date.now()
    }

    const updated = [...apps, newApp]
    setApps(updated)
    localStorage.setItem('winify-apps', JSON.stringify(updated))
    
    setIsAddModalOpen(false)
    resetWizard()
  }
  
  const resetWizard = () => {
    setNewAppPath('')
    setNewAppName('')
    setSelectedBottle('Default')
    setNewBottleName('')
  }

  const handleDeleteApp = (id: string) => {
    const updated = apps.filter(a => a.id !== id)
    setApps(updated)
    localStorage.setItem('winify-apps', JSON.stringify(updated))
  }

  const runTick = async (app: AppShortcut) => {
    await window.api.runProgram(app.exePath, app.bottle)
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans select-none">
      {/* Header */}
      <header className="border-b px-6 py-4 flex items-center justify-between sticky top-0 bg-background/95 backdrop-blur z-10">
        <div className="flex items-center gap-2">
          <div className="size-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-sm">
             <Monitor size={18} strokeWidth={2.5} />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Winify</h1>
        </div>
        <nav className="flex items-center gap-1 bg-secondary/50 p-1 rounded-lg border border-border/50">
          {[
            { id: 'library', icon: Box, label: 'Library' },
            { id: 'bottles', icon: HardDrive, label: 'Bottles' },
            { id: 'settings', icon: Settings, label: 'Settings' }
          ].map((tab) => (
             <button
               key={tab.id}
               onClick={() => setActiveTab(tab.id)}
               className={cn(
                 "px-3 py-1.5 text-sm font-medium rounded-md transition-all flex items-center gap-2",
                 activeTab === tab.id
                   ? "bg-background shadow-sm text-foreground" 
                   : "text-muted-foreground hover:bg-background/50 hover:text-foreground"
               )}
             >
               <tab.icon size={16} />
               {tab.label}
             </button>
          ))}
        </nav>
      </header>
      
      {/* Warning Banner */}
      {!checkingWine && !wineVersion && (
        <div className="bg-destructive/15 text-destructive px-6 py-2 text-sm font-medium flex items-center justify-center gap-2">
          <AlertTriangle size={16} />
          <span>Wine is not detected! Run "brew install --cask wine-stable" in your terminal.</span>
        </div>
      )}
      
      <main className="flex-1 container mx-auto p-6 overflow-y-auto">
        {/* LIBRARY TAB */}
        {activeTab === 'library' && (
           <div className="space-y-6">
             <div className="flex items-center justify-between">
                <h2 className="text-2xl font-bold tracking-tight">My Programs</h2>
                <button 
                  onClick={() => setIsAddModalOpen(true)}
                  disabled={!wineVersion}
                  className="bg-primary text-primary-foreground hover:bg-primary/90 h-9 px-4 py-2 inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium transition-colors focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 shadow"
                >
                  <Plus size={16} className="mr-2" />
                  Add Program
                </button>
             </div>

             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
               {apps.map(app => (
                 <div key={app.id} className="group relative border rounded-xl p-4 bg-card hover:shadow-md transition-all flex flex-col gap-3">
                    <div className="flex items-start justify-between">
                      <div className="size-12 rounded-lg bg-secondary flex items-center justify-center">
                        <Monitor className="text-muted-foreground" size={24} />
                      </div>
                      <button 
                        onClick={() => handleDeleteApp(app.id)}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                    <div>
                      <h3 className="font-semibold truncate" title={app.name}>{app.name}</h3>
                      <p className="text-xs text-muted-foreground flex items-center gap-1">
                        <HardDrive size={10} />
                        {app.bottle}
                      </p>
                    </div>
                    <button 
                      onClick={() => runTick(app)}
                      className="mt-2 w-full bg-secondary hover:bg-secondary/80 text-secondary-foreground h-8 rounded-md text-sm font-medium flex items-center justify-center gap-2 transition-colors"
                    >
                      <Play size={14} fill="currentColor" />
                      Run
                    </button>
                 </div>
               ))}

               {apps.length === 0 && (
                 <div 
                   onClick={() => wineVersion && setIsAddModalOpen(true)}
                   className="border border-dashed border-muted-foreground/25 rounded-xl p-8 flex flex-col items-center justify-center text-center text-muted-foreground bg-muted/5 hover:bg-muted/10 transition-colors cursor-pointer"
                 >
                   <div className="size-12 rounded-full bg-muted flex items-center justify-center mb-3">
                      <Plus size={24} />
                   </div>
                   <p className="font-medium">Install New Program</p>
                   <p className="text-xs mt-1">Select an .exe file to get started</p>
                 </div>
               )}
             </div>
           </div>
        )}
        
        {/* BOTTLES TAB */}
        {activeTab === 'bottles' && (
           <div className="space-y-6">
             <h2 className="text-2xl font-bold tracking-tight">Bottles Manager</h2>
             <div className="grid gap-4">
               {bottles.map(b => (
                 <div key={b} className="p-4 border rounded-lg bg-card flex items-center justify-between">
                   <div className="flex items-center gap-3">
                     <HardDrive className="text-muted-foreground" />
                     <div>
                       <p className="font-medium">{b}</p>
                       <p className="text-xs text-muted-foreground">Local Wine Prefix</p>
                     </div>
                   </div>
                   <span className="text-xs bg-secondary px-2 py-1 rounded">Ready</span>
                 </div>
               ))}
             </div>
           </div>
        )}

        {/* SETTINGS TAB */}
        {activeTab === 'settings' && (
           <div className="max-w-2xl mx-auto space-y-6">
             <h2 className="text-2xl font-bold tracking-tight">Settings</h2>
             
             <div className="p-6 border rounded-xl bg-card space-y-4">
               <h3 className="font-semibold flex items-center gap-2">
                 <Monitor size={18} />
                 System Check
               </h3>
               <div className="flex items-center justify-between text-sm p-3 bg-muted/50 rounded-lg">
                 <span>Wine Version</span>
                 <span className={cn("font-mono", wineVersion ? "text-green-600 dark:text-green-400" : "text-destructive")}>
                   {wineVersion || 'Not Detected'}
                 </span>
               </div>
               {!wineVersion && (
                 <div className="text-sm text-muted-foreground">
                   Winify requires Wine to be installed.
                   <code className="block mt-2 p-2 bg-black text-white rounded text-xs select-all">
                     brew install --cask wine-stable
                   </code>
                 </div>
               )}
             </div>
           </div>
        )}
      </main>

      {/* ADD APP MODAL */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border shadow-lg w-full max-w-lg rounded-xl p-6 space-y-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="space-y-1">
              <h2 className="text-lg font-semibold">Add Windows Program</h2>
              <p className="text-sm text-muted-foreground">Configure the executable and environment.</p>
            </div>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Executable Path (.exe)</label>
                <div className="flex gap-2">
                  <input 
                    readOnly 
                    value={newAppPath} 
                    className="flex-1 h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    placeholder="Click browse..."
                  />
                  <button onClick={handleFileSelect} className="inline-flex h-9 items-center justify-center rounded-md border border-input bg-transparent px-3 text-sm font-medium shadow-sm hover:bg-accent hover:text-accent-foreground">
                    Browse
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">App Name</label>
                <input 
                  value={newAppName}
                  onChange={(e) => setNewAppName(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  placeholder="My Program"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Bottle (Environment)</label>
                <select 
                  value={selectedBottle}
                  onChange={(e) => setSelectedBottle(e.target.value)}
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  {bottles.map(b => <option key={b} value={b}>{b}</option>)}
                  <option value="new">+ Create New Bottle...</option>
                </select>
              </div>

              {selectedBottle === 'new' && (
                <div className="space-y-2 animate-in slide-in-from-top-2">
                  <label className="text-sm font-medium">New Bottle Name</label>
                  <input 
                    value={newBottleName}
                    onChange={(e) => setNewBottleName(e.target.value)}
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    placeholder="e.g. Gaming, Office2010"
                  />
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button onClick={() => setIsAddModalOpen(false)} className="px-4 py-2 text-sm font-medium hover:bg-accent rounded-md">Cancel</button>
              <button 
                onClick={handleSaveApp}
                disabled={!newAppPath || !newAppName || (selectedBottle === 'new' && !newBottleName)}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 rounded-md text-sm font-medium shadow disabled:opacity-50"
              >
                Add Program
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App