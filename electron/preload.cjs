const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  minimize: () => ipcRenderer.send('window:minimize'),
  toggleMaximize: () => ipcRenderer.send('window:toggle-maximize'),
  close: () => ipcRenderer.send('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:is-maximized'),
  onMaximizeChange: (cb) => {
    const listener = (_e, value) => cb(value)
    ipcRenderer.on('window:maximized', listener)
    return () => ipcRenderer.removeListener('window:maximized', listener)
  },
  importSave: () => ipcRenderer.invoke('save:import'),
  reimportSave: (levelPath) => ipcRenderer.invoke('save:reimport', { levelPath }),
  editSave: (payload) => ipcRenderer.invoke('save:edit', payload),
  editPlayer: (payload) => ipcRenderer.invoke('save:edit-player', payload),
  readInventory: (payload) => ipcRenderer.invoke('save:read-inventory', payload),
  listChests: (levelPath) => ipcRenderer.invoke('save:list-chests', { levelPath }),
  worldMeta: (levelPath) => ipcRenderer.invoke('save:world-meta', { levelPath }),
  renameWorld: (payload) => ipcRenderer.invoke('save:rename-world', payload),
  worldOption: (levelPath) => ipcRenderer.invoke('save:world-option', { levelPath }),
  editWorldOption: (payload) => ipcRenderer.invoke('save:edit-world-option', payload),
  listBackups: (payload) => ipcRenderer.invoke('save:list-backups', payload),
  restoreBackup: (payload) => ipcRenderer.invoke('save:restore-backup', payload),
  fixHostSave: (payload) => ipcRenderer.invoke('save:fix-host', payload),
})
