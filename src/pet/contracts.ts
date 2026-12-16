import type { Rect } from './geometry.ts';
import type { TaskAction, Tasks, Timer } from './tasks.ts';

export type Pose =
  | 'idle'
  | 'groom'
  | 'sleep'
  | 'wake'
  | 'stretch'
  | 'rub'
  | 'sulk'
  | 'lift'
  | 'land'
  | 'pounce'
  | 'focus'
  | 'peek'
  | 'walk'
  | 'offer';
export type Point = { x: number; y: number };
export type Settings = {
  size: 'small' | 'medium' | 'large';
  onTop: boolean;
  mouseSync: boolean;
  typingSync: boolean;
  through: boolean;
  quiet: boolean;
  roam: boolean;
  hidden: boolean;
};
export type SavedState = { tasks: Tasks; settings: Settings; position: Point | null };
export type PetState = {
  tasks: Tasks;
  settings: Settings;
  revision: number;
  storageWarning: string;
  mouseSyncFailed: boolean;
  typingSyncFailed: boolean;
};
export type Page = 'note' | 'timer' | 'settings';
export type Command =
  | TaskAction
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'reset' }
  | { type: 'home' };
export type SurfaceState = {
  timer: Timer | null;
  hasNote: boolean;
  settings: Settings;
  locked: boolean;
  nativeShape: boolean;
  mouseSyncActive: boolean;
};
export type Cue = 'pet' | 'lift' | 'land' | 'play' | 'alarm' | 'done' | 'cancelGesture';
export type PetEvent =
  | { type: 'surface'; state: SurfaceState }
  | { type: 'panel'; state: PetState; page?: Page }
  | { type: 'point'; point: Point }
  | { type: 'gaze'; x: number; y: number }
  | { type: 'tap' }
  | { type: 'noteStrike'; id: string }
  | { type: 'clearNoteStrikes' }
  | { type: 'mouseButtons'; buttons: number }
  | { type: 'keyDemo' }
  | { type: 'cue'; cue: Cue };
export type Intent =
  'down' | 'up' | 'cancel' | 'menu' | 'note' | 'timer' | 'settings' | 'hit' | 'miss';
export type PetApi = {
  subscribe(callback: (event: PetEvent) => void): () => void;
  ready(): void;
  panelTap(id?: string): void;
  clearNoteStrikes(): void;
  shape(rects: Rect[]): void;
  intent(name: Intent, point?: Point): void;
  command(command: Command, revision: number): Promise<{ error?: string }>;
  closePanel(): void;
};
declare global {
  interface Window {
    pet: PetApi;
  }
}
