import { contextBridge, ipcRenderer } from 'electron';
import type { PetApi, PetEvent } from './contracts.ts';

const api: PetApi = {
  subscribe(callback) {
    const handler = (_: Electron.IpcRendererEvent, event: PetEvent) => callback(event);
    ipcRenderer.on('pet:event', handler);
    return () => ipcRenderer.removeListener('pet:event', handler);
  },
  ready: () => ipcRenderer.send('pet:ready'),
  panelTap: (id) => ipcRenderer.send('pet:panelTap', id),
  clearNoteStrikes: () => ipcRenderer.send('pet:clearNoteStrikes'),
  shape: (rects) => ipcRenderer.send('pet:shape', rects),
  intent: (name, point) => ipcRenderer.send('pet:intent', name, point),
  command: (command, revision) => ipcRenderer.invoke('pet:command', command, revision),
  closePanel: () => ipcRenderer.send('pet:close'),
};
contextBridge.exposeInMainWorld('pet', api);
