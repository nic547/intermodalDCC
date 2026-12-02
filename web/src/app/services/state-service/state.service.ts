import { Injectable, type WritableSignal, signal } from '@angular/core';
import type { Engine, PersistentEngine } from '../../engine/types';
@Injectable({
    providedIn: 'root',
})
export class StateService {

    private activeEnginesSignal: WritableSignal<Engine[]> = signal([]);
    get activeEngines() {
        return this.activeEnginesSignal.asReadonly();
    }

    public editingEngine: WritableSignal<PersistentEngine | null> = signal(null);

    public activateEngine(engine: Engine): void {
        if (this.activeEnginesSignal().some((e) => e.id === engine.id)) {
            console.warn('Engine is already active:', engine);
            return;
        }

        this.activeEnginesSignal.update((v) => [...v, engine]);
    }

    public updateActiveEngine(updated: Engine): void {
        this.activeEnginesSignal.update((v) =>
            v.map((e) => (e.id === updated.id ? updated : e)),
        );
    }

    public deactivateEngine(engine: Engine): void {
        this.activeEnginesSignal.update((v) => v.filter((e) => e.id !== engine.id));
    }

    public showSettings: WritableSignal<boolean> = signal(false);
}
